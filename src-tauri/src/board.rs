//! Desktop file references. No file moves, shell execution of dropped targets or directory scans.
use crate::{AppState, win32::{app_search, apps_enum, window_manager::{self, MonitorRect}}};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};
use parking_lot::Mutex;

const KEY: &str = "desktop_containers_v1";
static WRITE: Mutex<()> = Mutex::new(());

#[derive(serde::Serialize, serde::Deserialize, Default)]
#[serde(default)]
pub struct Group {
    id: u64,
    name: String,
    paths: Vec<String>,
    detached: bool,
    sort: String,
}

pub fn panel_id(label: &str) -> Option<u64> {
    let tail = label.strip_prefix("board-")?;
    tail.parse::<u64>().ok().filter(|id| *id > 0 && id.to_string() == tail)
}

pub fn fit(mut r: MonitorRect, work: MonitorRect) -> MonitorRect {
    r.width = r.width.max(270).min(work.width);
    r.height = r.height.max(190).min(work.height);
    r.x = r.x.clamp(work.x, work.x.saturating_add_unsigned(work.width - r.width));
    r.y = r.y.clamp(work.y, work.y.saturating_add_unsigned(work.height - r.height));
    r
}

fn load(state: &AppState) -> Result<Vec<Group>, String> {
    let mut groups: Vec<Group> = serde_json::from_str(&state.db.kv_get(KEY).unwrap_or_else(|| "[]".into()))
        .map_err(|e| e.to_string())?;
    // Version one stored only name and paths. Give those groups stable IDs before any edits.
    for (i, group) in groups.iter_mut().enumerate() {
        if group.id == 0 { group.id = i as u64 + 1; }
    }
    Ok(groups)
}

fn local(path: &str) -> bool {
    app_search::is_local_path(path) && path.len() >= 3 && path.len() <= 4096
        && !path[2..].contains([':', '"', '/', '%']) && !path.chars().any(char::is_control)
        && !path[3..].split('\\').any(|part| part == "." || part == "..")
}

fn append(group: &mut Group, paths: Vec<String>) -> Result<(), String> {
    let mut next = group.paths.clone();
    for raw in paths {
        let path = raw.strip_prefix(r"\\?\").unwrap_or(&raw).trim_matches('"');
        if !local(path) { return Err("path".into()); }
        if !next.iter().any(|p| p.eq_ignore_ascii_case(path)) {
            if next.len() >= 256 { return Err("limit".into()); }
            next.push(path.to_owned());
        }
    }
    group.paths = next;
    Ok(())
}

fn enabled(state: &AppState) -> bool {
    !state.settings.read().disabled_modules.iter().any(|id| id == "board")
}

#[tauri::command]
pub async fn restore_boards(app: AppHandle, window: WebviewWindow, state: State<'_, AppState>) -> Result<(), String> {
    if !(window.label() == "dock" || window.label().starts_with("dock-")) || !enabled(&state) {
        return Err("disabled".into());
    }
    for group in load(&state)?.into_iter().filter(|g| g.detached) {
        let label = format!("board-{}", group.id);
        if app.get_webview_window(&label).is_none() {
            if !enabled(&state) { break; }
            if !load(&state)?.iter().any(|g| g.id == group.id && g.detached) { continue; }
            window_manager::open_modal(&app, &label, None)?;
            tokio::time::sleep(std::time::Duration::from_millis(120)).await;
        }
    }
    Ok(())
}

fn remember(window: &WebviewWindow, state: &AppState) -> Result<(), String> {
    if window.is_minimized().unwrap_or(true) { return Ok(()); }
    let pos = window.outer_position().map_err(|e| e.to_string())?;
    let size = window.outer_size().map_err(|e| e.to_string())?;
    let rect = MonitorRect { x: pos.x, y: pos.y, width: size.width, height: size.height };
    let json = serde_json::to_string(&rect).map_err(|e| e.to_string())?;
    state.db.kv_set(window.label(), &json).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn desktop_board(
    app: AppHandle, window: WebviewWindow, state: State<'_, AppState>,
    action: String, id: Option<u64>, value: Option<String>, paths: Option<Vec<String>>,
) -> Result<Vec<Group>, String> {
    let own = panel_id(window.label());
    if (window.label() != "board" && own.is_none()) || !enabled(&state) || (own.is_some() && id != own) {
        return Err("disabled".into());
    }
    if action == "remember" && own.is_some() {
        remember(&window, &state)?;
        return Ok(vec![]);
    }
    if action == "hide" {
        if let Some(panel) = id.and_then(|id| app.get_webview_window(&format!("board-{id}"))) {
            remember(&panel, &state)?;
        }
    }
    let mut open = None;
    let mut reveal = None;
    let value = value.unwrap_or_default();
    let mut changed = true;
    let groups = {
        // Never replace a snapshot sent by a renderer. Apply one operation to the latest data.
        let _guard = WRITE.lock();
        let mut groups = load(&state)?;
        match action.as_str() {
            "list" => changed = false,
            "create" if own.is_none() => {
                if groups.len() >= 32 || value.trim().is_empty() || value.len() > 256 { return Err("limit".into()); }
                let id = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
                    .map_err(|e| e.to_string())?.as_millis() as u64;
                let id = id.max(groups.iter().map(|g| g.id).max().unwrap_or(0).saturating_add(1));
                groups.push(Group { id, name: value.trim().to_owned(), detached: true, ..Default::default() });
                open = Some(id);
            }
            _ => {
                let index = groups.iter().position(|g| Some(g.id) == id).ok_or("missing")?;
                let group = &mut groups[index];
                match action.as_str() {
                    "add" => append(group, paths.unwrap_or_default())?,
                    "remove" => group.paths.retain(|p| p != &value),
                    "sort" if matches!(value.as_str(), "extension" | "category" | "manual") => group.sort = value,
                    "delete" if own.is_none() && !group.detached && group.paths.is_empty() => { groups.remove(index); }
                    "show" if own.is_none() => { group.detached = true; open = id; }
                    "hide" => group.detached = false,
                    "reveal" if local(&value) && group.paths.contains(&value) => {
                        changed = false;
                        reveal = Some(value);
                    }
                    _ => return Err("invalid".into()),
                }
            }
        }
        if changed {
            let json = serde_json::to_string(&groups).map_err(|e| e.to_string())?;
            if json.len() > 1_048_576 { return Err("limit".into()); }
            state.db.kv_set(KEY, &json).map_err(|e| e.to_string())?;
        }
        groups
    };
    if changed { let _ = app.emit("board:changed", ()); }
    if let Some(path) = reveal {
        if !std::path::Path::new(&path).exists() { return Err("missing".into()); }
        apps_enum::shell_open("explorer.exe", Some(&format!("/select,\"{path}\"")))?;
    }
    if let Some(id) = open { window_manager::open_modal(&app, &format!("board-{id}"), None)?; }
    if action == "hide" {
        window_manager::close_modal(&app, &format!("board-{}", id.ok_or("missing")?))?;
    }
    Ok(groups)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn migrate_and_append_without_duplicates() {
        let mut group: Group = serde_json::from_str(r#"{"name":"Estudos","paths":["C:\\missing.pdf"]}"#).unwrap();
        append(&mut group, vec![r"\\?\C:\MISSING.pdf".into(), r"D:\Fotos".into()]).unwrap();
        assert_eq!(group.paths, [r"C:\missing.pdf", r"D:\Fotos"]);
        assert!(append(&mut group, vec![r"D:\ok".into(), r"\\server\share".into()]).is_err());
        assert_eq!(group.paths.len(), 2);
        for path in ["C:", "C:\\a\"b", r"C:\..\x", "https://example.com", r"C:\file:stream"] { assert!(!local(path)); }
    }
    #[test]
    fn restore_with_changed_work_area() {
        let work = MonitorRect { x: -1400, y: 0, width: 1400, height: 800 };
        let saved = MonitorRect { x: -1300, y: 40, width: 400, height: 250 };
        assert_eq!(fit(saved, work), saved);
        assert_eq!(fit(MonitorRect { x: 900, y: -100, width: 2000, height: 1600 }, work), work);
        assert_eq!(panel_id("board-42"), Some(42));
        for label in ["board-0", "board--1", "board-2&tab=x", "dock"] { assert_eq!(panel_id(label), None); }
    }
}

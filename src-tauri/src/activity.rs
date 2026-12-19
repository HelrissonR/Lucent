// Optional activity indicators. Return counts and sizes only, never camera app or file names.
use windows::Win32::System::Registry::{
    HKEY, HKEY_CURRENT_USER, KEY_READ, RRF_RT_REG_QWORD, RegCloseKey, RegEnumKeyExW,
    RegGetValueW, RegOpenKeyExW,
};
use windows::core::{PCWSTR, PWSTR};
use crate::win32::{wide, from_wide};

fn timestamp(key: HKEY, sub: &str, name: &str) -> Option<u64> {
    let path = wide(sub);
    let field = wide(name);
    let mut value = 0u64;
    let mut size = 8;
    let result = unsafe { RegGetValueW(key, PCWSTR(path.as_ptr()), PCWSTR(field.as_ptr()),
        RRF_RT_REG_QWORD, None, Some(&mut value as *mut u64 as _), Some(&mut size)) };
    (result.is_ok() && size == 8).then_some(value)
}

// Windows' privacy settings report in-progress use with a nonzero start and a zero stop.
fn camera_active() -> bool {
    let root = r"Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\webcam";
    for path in [root.to_string(), format!(r"{root}\NonPackaged")] {
        let path = wide(&path);
        let mut key = HKEY::default();
        if unsafe { RegOpenKeyExW(HKEY_CURRENT_USER, PCWSTR(path.as_ptr()), None, KEY_READ, &mut key) }.is_err() { continue; }
        let mut active = false;
        for i in 0..512 {
            let mut name = [0u16; 512];
            let mut len = name.len() as u32;
            if unsafe { RegEnumKeyExW(key, i, Some(PWSTR(name.as_mut_ptr())), &mut len, None, None, None, None) }.is_err() { break; }
            let sub = from_wide(&name[..len as usize]);
            if timestamp(key, &sub, "LastUsedTimeStart").unwrap_or(0) > 0 && timestamp(key, &sub, "LastUsedTimeStop") == Some(0) {
                active = true;
                break;
            }
        }
        unsafe { let _ = RegCloseKey(key); }
        if active { return true; }
    }
    false
}

fn partial_downloads() -> (usize, u64) {
    let Some(dir) = crate::diagnostics::dirs_downloads() else { return (0,0) };
    let Ok(entries) = std::fs::read_dir(dir) else { return (0,0) };
    let mut count = 0;
    let mut bytes = 0u64;
    for entry in entries.take(4096).flatten() {
        let path = entry.path();
        if !matches!(path.extension().and_then(|s| s.to_str()), Some("crdownload" | "part")) { continue; }
        if let Ok(meta) = entry.metadata() {
            if meta.is_file() && meta.modified().ok().and_then(|m| m.elapsed().ok()).is_some_and(|age| age.as_secs() < 120) {
                count += 1;
                bytes = bytes.saturating_add(meta.len());
            }
        }
    }
    (count, bytes)
}

#[tauri::command]
pub async fn device_activity() -> Result<(bool, usize, u64), String> {
    tauri::async_runtime::spawn_blocking(|| {
        let (count, bytes) = partial_downloads();
        (camera_active(), count, bytes)
    }).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub fn power_status() -> (bool, Option<u8>, bool) {
    crate::win32::telemetry::battery()
}

// Only the fixed Windows wallpaper cache, locally decoded in WebView2 on explicit opt-in.
#[tauri::command]
pub async fn wallpaper_sample(window: tauri::WebviewWindow) -> Result<tauri::ipc::Response, String> {
    if window.label() != "controls" || crate::safe_mode() { return Err("Unavailable".into()); }
    tauri::async_runtime::spawn_blocking(|| {
        use std::io::Read;
        let path = std::path::PathBuf::from(std::env::var_os("APPDATA").ok_or("APPDATA")?)
            .join(r"Microsoft\Windows\Themes\TranscodedWallpaper");
        let mut bytes = Vec::new();
        std::fs::File::open(path).map_err(|e| e.to_string())?.take(16 * 1024 * 1024 + 1)
            .read_to_end(&mut bytes).map_err(|e| e.to_string())?;
        if bytes.len() > 16 * 1024 * 1024 || !(bytes.starts_with(&[255,216,255]) || bytes.starts_with(b"\x89PNG") || bytes.starts_with(b"BM")) {
            return Err("Unsupported wallpaper".to_string());
        }
        Ok(tauri::ipc::Response::new(bytes))
    }).await.map_err(|e| e.to_string())?
}

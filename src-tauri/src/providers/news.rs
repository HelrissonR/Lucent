//! User-triggered public feeds. Callers select an ID, never a native-fetch URL.
use std::time::Duration;
use once_cell::sync::Lazy;
use reqwest::{Client, redirect::Policy};

const MAX_BYTES: usize = 2 * 1024 * 1024;
fn endpoint(source: &str) -> Option<&'static str> {
    match source {
        "technology" => Some("https://tecnoblog.net/feed/"),
        "concursos" => Some("https://noticiasconcursos.com.br/concursos-publicos/feed/"),
        "ai" => Some("https://olhardigital.com.br/editorias/inteligencia-artificial/feed/"),
        "cars" => Some("https://motor1.uol.com.br/rss/news/all/"),
        "motorcycles" => Some("https://motonline.com.br/noticia/feed/"),
        "streaming" => Some("https://olhardigital.com.br/editorias/cinema-e-streaming/feed/"),
        _ => None,
    }
}

static CLIENT: Lazy<Result<Client, reqwest::Error>> = Lazy::new(|| Client::builder()
    .https_only(true).redirect(Policy::none()).timeout(Duration::from_secs(8))
    .connect_timeout(Duration::from_secs(4)).user_agent("Lucent News Widget/2.1.5")
    .build());

fn fits(current: usize, incoming: usize) -> bool { incoming <= MAX_BYTES.saturating_sub(current) }

pub async fn fetch(source: &str) -> Result<String, String> {
    let url = endpoint(source).ok_or("unsupported news source")?;
    fetch_url(url, "application/rss+xml, application/atom+xml, application/xml, text/xml").await
}

fn article_url(source: &str, value: &str) -> Option<reqwest::Url> {
    let publisher = reqwest::Url::parse(endpoint(source)?).ok()?;
    let url = reqwest::Url::parse(value).ok()?;
    let host = |name: &str| name.strip_prefix("www.").unwrap_or(name).to_ascii_lowercase();
    (url.scheme() == "https" && url.username().is_empty() && url.password().is_none() && url.query().is_none() && url.fragment().is_none()
        && host(url.host_str()?) == host(publisher.host_str()?) && url.port_or_known_default() == Some(443)).then_some(url)
}

pub async fn article(source: &str, value: &str) -> Result<String, String> {
    let url = article_url(source, value).ok_or("unsupported news article")?;
    fetch_url(url.as_str(), "text/html").await
}

async fn fetch_url(url: &str, accept: &str) -> Result<String, String> {
    let client = CLIENT.as_ref().map_err(|_| "news client unavailable")?;
    let mut response = client.get(url).header("Accept", accept)
        .send().await.map_err(|_| "news source unavailable")?;
    if !response.status().is_success() { return Err("news source returned an error".into()); }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "news response interrupted")? {
        if !fits(bytes.len(), chunk.len()) { return Err("news feed exceeds 2 MiB".into()); }
        bytes.extend_from_slice(&chunk);
    }
    String::from_utf8(bytes).map_err(|_| "news feed is not UTF-8".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_fixed_public_sources_are_allowed() {
        for id in ["technology", "concursos", "ai", "cars", "motorcycles", "streaming"] {
            let url = reqwest::Url::parse(endpoint(id).unwrap()).unwrap();
            assert_eq!(url.scheme(), "https");
            assert!(url.username().is_empty() && url.password().is_none() && url.query().is_none());
        }
        for value in ["", "http://localhost", "https://example.com", "../ai", "AI"] { assert!(endpoint(value).is_none()); }
    }
    #[test]
    fn article_requests_stay_on_the_selected_public_publisher() {
        assert!(article_url("technology", "https://tecnoblog.net/noticias/example/").is_some());
        for value in ["http://tecnoblog.net/x", "https://tecnoblog.net.evil.test/x", "https://localhost/x", "https://user:pass@tecnoblog.net/x", "https://tecnoblog.net/x?url=secret", "https://tecnoblog.net:444/x"] { assert!(article_url("technology", value).is_none()); }
        assert!(article_url("unknown", "https://tecnoblog.net/x").is_none());
    }
    #[test]
    fn decoded_response_is_bounded_even_at_integer_limits() {
        assert!(fits(0, MAX_BYTES));
        assert!(!fits(MAX_BYTES, 1));
        assert!(!fits(0, MAX_BYTES + 1));
        assert!(!fits(usize::MAX, 1));
    }
}

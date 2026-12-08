//! Opt-in test binary refuses to open the regular Lucent data directory.
use std::path::{Path, PathBuf};

fn profile_path(value: Option<&std::ffi::OsStr>) -> Option<PathBuf> {
    value.map(PathBuf::from).filter(|path| path.is_absolute())
}

pub fn directory() -> Option<PathBuf> {
    profile_path(std::env::var_os("LUCENT_TEST_PROFILE").as_deref())
}

pub fn valid_environment() -> bool { directory().is_some() }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_explicit_absolute_profile_is_allowed() {
        assert!(profile_path(Some(Path::new(r"C:\LucentTest\perfil-teste").as_os_str())).is_some());
        assert!(profile_path(Some(Path::new("relative").as_os_str())).is_none());
        assert!(profile_path(None).is_none());
    }
}

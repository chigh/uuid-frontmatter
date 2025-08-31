# CHANGELOG

## [1.2.0] - 2025-08-31
### Added
- **Ignore folders** option: auto-add will skip these (with subfolders).
- Updated settings UI with multiline text area for folder list.

### Known Issues / Limitations
- Ignore list is vault-relative (no absolute paths or wildcards).
- Matching is case-sensitive.
- Auto-add is skipped in ignored folders, but manual commands still work.

---

## [1.1.1] - 2025-08-31
### Fixed
- Switched to Obsidian's `processFrontMatter` API to preserve whitespace after YAML.
- Resolved rendering bug where `---` could merge with the first line of content.

### Known Issues / Limitations
- UUIDs only added in YAML frontmatter at the top of a note.
- No folder-level ignore option yet (added later in 1.2.0).
- Case sensitivity applies when reading existing `uuid:`.

---

## [1.1.0] - 2025-08-31
### Added
- **Auto-add UUID on new notes** option with toggle in settings and command palette.
- Optional **uniqueness check** against a vault index (off by default).

### Known Issues / Limitations
- Uniqueness check may cause a small delay in very large vaults.
- Ignore folders not yet supported (introduced in 1.2.0).
- Auto-add affects all new notes unless disabled.

---

## [1.0.0] - 2025-08-30
### Added
- Initial release.
- Commands:
  - Add UUID (if missing)
  - Regenerate UUID (force)

### Known Issues / Limitations
- No auto-add on new notes.
- No uniqueness check.
- No folder ignore list.

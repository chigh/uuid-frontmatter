# UUID Frontmatter (Obsidian Plugin)

Adds a **UUIDv4** to the current note's YAML frontmatter:

```yaml
uuid: b97a8e30-5a9b-45d4-b2ce-85b421d2a2e1
````

If the note has no YAML, the plugin creates one at the top.

---

## ✨ Features

* **Commands**

  * **Add UUID (if missing)** - inserts `uuid:` only when not present.
  * **Regenerate UUID (force)** - creates or replaces the existing `uuid:` value.
  * **Toggle: Auto-add UUID on new notes** - quick on/off switch.

* **Automatic UUIDs**

  * Optionally auto-assigns UUIDs when new notes are created.
  * Uses Obsidian's `processFrontMatter` API to preserve whitespace and formatting.

* **Ignore Folders**

  * Configure a list of folders to skip (e.g. `Templates/`).
  * Notes created there will not get auto UUIDs.
  * Manual commands still work inside ignored folders.

* **Uniqueness Check (optional)**

  * If enabled, maintains a vault index of existing UUIDs.
  * Regenerates automatically if a collision is detected.
  * Collisions are astronomically rare with UUIDv4, so this is off by default.

---

## ⚙️ Settings

Found under **Settings → Community plugins → UUID Frontmatter**:

* **Auto-add UUID on new notes**
  Automatically inserts a UUID into YAML when a note is created.

* **Enforce unique UUIDs**
  Check across the vault for collisions before committing a new UUID.

* **Ignore folders (auto-add skips these)**
  One folder path per line (vault-relative).
  Example:

  ```
  Templates
  Archive/Old
  ```

---

## 📦 Installation

1. Place this folder inside your vault:
   `.obsidian/plugins/uuid-frontmatter/`

2. Ensure it contains:

   * `manifest.json`
   * `main.js`
   * `README.md`

3. Reload Obsidian and enable **UUID Frontmatter** under
   **Settings → Community plugins**.

---

## 🔒 Notes

* UUIDs are generated using `crypto.randomUUID()` when available,
  falling back to secure random byte generation.
* Frontmatter editing is handled via Obsidian's `processFrontMatter`,
  so spacing and formatting outside YAML are preserved.
* Ignored folders only affect auto-add. You can always run commands manually.

---

## ⚠️ Known Issues / Limitations

* **Ignore list is vault-relative**
  Paths must be written relative to the vault root.
  For example, `Templates` skips `Templates/` and subfolders.
  Wildcards (`*`, `**`) and absolute paths are not supported.

* **Case sensitivity**
  Folder matching is case-sensitive, consistent with how Obsidian stores paths.

* **Uniqueness check**
  Disabled by default since UUIDv4 collisions are astronomically rare.
  When enabled, a vault-wide UUID index is built in memory;
  this can briefly take time in very large vaults.

* **Frontmatter only**
  The plugin only works with YAML blocks at the very top of notes.
  Inline `uuid:` elsewhere in the file is ignored.


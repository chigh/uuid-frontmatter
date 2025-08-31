// UUID Frontmatter (frontmatter-API + auto-on-new + ignore folders + optional uniqueness)

let Plugin, Notice, PluginSettingTab, Setting;
try { ({ Plugin, Notice, PluginSettingTab, Setting } = require('obsidian')); }
catch (e) {
  if (typeof globalThis !== 'undefined' && globalThis.obsidian) {
    ({ Plugin, Notice, PluginSettingTab, Setting } = globalThis.obsidian);
  } else {
    console.error('[uuid-frontmatter] import error:', e);
  }
}

const DEFAULT_SETTINGS = {
  autoOnNewNote: false,
  enforceUnique: false,         // optional uniqueness check (from earlier version)
  ignoreFolders: [],            // NEW: array of folder path prefixes to skip for auto-add
};

function uuidv4() {
  try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (_) {}
  const getRandom = () => {
    try { if (typeof window !== 'undefined' && window.crypto?.getRandomValues) { const a = new Uint8Array(1); window.crypto.getRandomValues(a); return a[0]; } } catch (_) {}
    try { const nodeCrypto = require('crypto'); return nodeCrypto.randomBytes(1)[0]; } catch (_) {}
    return Math.floor(Math.random() * 256);
  };
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = getRandom();
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // v4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
  const hex = [...bytes].map(b => b.toString(16).padStart(2, '0'));
  return [hex.slice(0,4).join(''), hex.slice(4,6).join(''), hex.slice(6,8).join(''), hex.slice(8,10).join(''), hex.slice(10,16).join('')].join('-');
}

class UUIDFrontmatterSettingTab extends PluginSettingTab {
  constructor(app, plugin){ super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl('h2', { text: 'UUID Frontmatter Settings' });

    new Setting(containerEl)
      .setName('Auto-add UUID on new notes')
      .setDesc('When enabled, every newly created Markdown note gets a UUID in YAML automatically.')
      .addToggle(t => t
        .setValue(this.plugin.settings.autoOnNewNote)
        .onChange(async v => {
          this.plugin.settings.autoOnNewNote = v;
          await this.plugin.saveSettings();
          new Notice(`UUID Frontmatter: Auto on new notes ${v ? 'enabled' : 'disabled'}.`, 2000);
        }));

    new Setting(containerEl)
      .setName('Enforce unique UUIDs')
      .setDesc('Regenerates on collision using a cached vault index (extremely rare). Off by default.')
      .addToggle(t => t
        .setValue(this.plugin.settings.enforceUnique)
        .onChange(async v => {
          this.plugin.settings.enforceUnique = v;
          await this.plugin.saveSettings();
          if (v) this.plugin.ensureIndexHydrated();
          new Notice(`UUID Frontmatter: Enforce unique ${v ? 'enabled' : 'disabled'}.`, 2000);
        }));

    // NEW: ignore folders textarea (one per line)
    const hint = document.createElement('div');
    hint.addClass('setting-item-description');
    hint.textContent = 'One folder per line. Matches by prefix; subfolders are included. Example: "Templates" or "Archive/Old".';

    new Setting(containerEl)
      .setName('Ignore folders (auto-add skips these)')
      .setDesc(hint)
      .addTextArea(t => {
        t.setPlaceholder('Templates\nArchive/Old')
         .setValue(this.plugin.settings.ignoreFolders.join('\n'))
         .onChange(async (val) => {
           this.plugin.settings.ignoreFolders = sanitizeIgnoreList(val);
           await this.plugin.saveSettings();
         });
        t.inputEl.rows = 5;
        t.inputEl.cols = 40;
      });
  }
}

function sanitizeIgnoreList(text) {
  // Split by lines, trim, drop empties, normalize slashes, ensure trailing slash for prefix match
  return text.split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => s.replace(/\\/g, '/'))        // windows -> posix
    .map(s => s.replace(/^\/+/, ''))        // no leading slash in vault-relative paths
    .map(s => s.endsWith('/') ? s : s + '/');
}

class UUIDFrontmatterPlugin extends Plugin {
  constructor(app, manifest){
    super(app, manifest);
    this.uuidIndex = new Set();
    this.indexHydrated = false;
    this.hydrating = false;
  }

  async onload() {
    await this.loadSettings();

    // Commands
    this.addCommand({
      id: 'add-uuid-if-missing',
      name: 'Add UUID (if missing)',
      checkCallback: (checking) => this._runCommand(checking, false),
    });
    this.addCommand({
      id: 'regenerate-uuid',
      name: 'Regenerate UUID (force)',
      checkCallback: (checking) => this._runCommand(checking, true),
    });
    this.addCommand({
      id: 'toggle-auto-on-new',
      name: 'Toggle: Auto-add UUID on new notes',
      callback: async () => {
        this.settings.autoOnNewNote = !this.settings.autoOnNewNote;
        await this.saveSettings();
        new Notice(`UUID Frontmatter: Auto on new notes ${this.settings.autoOnNewNote ? 'enabled' : 'disabled'}.`, 2000);
      },
    });

    // Settings tab
    this.addSettingTab(new UUIDFrontmatterSettingTab(this.app, this));

    // Keep index fresh if enabled
    this.registerEvent(this.app.metadataCache.on('changed', (file, data) => {
      if (!this.settings.enforceUnique) return;
      const uuid = data?.frontmatter?.uuid;
      if (uuid) this.uuidIndex.add(String(uuid));
    }));

    // Auto UUID for new notes (skip ignored folders)
    this.registerEvent(this.app.vault.on('create', async (file) => {
      try {
        if (!this.settings.autoOnNewNote) return;
        if (!file || file.extension !== 'md') return;
        if (this._isIgnoredPath(file.path)) return;

        await this.app.fileManager.processFrontMatter(file, (fm) => {
          if (!fm.uuid) fm.uuid = this._generateUniqueUuidSyncIfEnabled();
        });
      } catch (e) { console.error('[uuid-frontmatter] auto-add error:', e); }
    }));

    if (this.settings.enforceUnique) this.ensureIndexHydrated();
  }

  _isIgnoredPath(filePath) {
    // Normalize using forward slashes (Obsidian uses posix-like paths)
    const p = String(filePath).replace(/\\/g, '/');
    // Ensure "Folder/" prefix; compare case-sensitive (Obsidian paths are case-sensitive in app)
    for (const raw of (this.settings.ignoreFolders || [])) {
      const prefix = raw.endsWith('/') ? raw : raw + '/';
      if (p.startsWith(prefix)) return true;
    }
    return false;
  }

  // Build/refresh UUID cache in small batches (only used if enforceUnique = true)
  async ensureIndexHydrated() {
    if (this.indexHydrated || this.hydrating) return;
    this.hydrating = true;
    this.uuidIndex.clear();
    const files = this.app.vault.getMarkdownFiles();
    const chunk = 200;
    for (let i = 0; i < files.length; i += chunk) {
      const slice = files.slice(i, i + chunk);
      for (const f of slice) {
        const cache = this.app.metadataCache.getFileCache(f);
        const uuid = cache?.frontmatter?.uuid;
        if (uuid) this.uuidIndex.add(String(uuid));
      }
      await new Promise(r => setTimeout(r, 0));
    }
    this.indexHydrated = true;
    this.hydrating = false;
    console.log('[uuid-frontmatter] UUID index hydrated with', this.uuidIndex.size, 'entries');
  }

  _generateUniqueUuidSyncIfEnabled() {
    if (!this.settings.enforceUnique || !this.indexHydrated) {
      return uuidv4();
    }
    let id = uuidv4();
    while (this.uuidIndex.has(id)) id = uuidv4();
    this.uuidIndex.add(id);
    return id;
  }

  _runCommand(checking, force) {
    const file = this.app?.workspace?.getActiveFile?.();
    if (!file) return false;
    if (checking) return true;
    this._ensureUuid(file, force).catch((err) => {
      console.error('[uuid-frontmatter] command error:', err);
      try { new Notice('UUID Frontmatter: ' + (err?.message || err), 6000); } catch (_) {}
    });
    return true;
  }

  async _ensureUuid(file, force) {
    await this.app.fileManager.processFrontMatter(file, (fm) => {
      if (force || !fm.uuid) {
        fm.uuid = this._generateUniqueUuidSyncIfEnabled();
      }
    });
    new Notice('UUID Frontmatter: done.', 1500);
  }

  async loadSettings(){ this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData()); }
  async saveSettings(){ await this.saveData(this.settings); }
}

module.exports = UUIDFrontmatterPlugin;

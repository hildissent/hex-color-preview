import { App, Plugin, PluginSettingTab, Setting } from 'obsidian';
import { Extension } from '@codemirror/state';
import {
  ViewPlugin, DecorationSet, Decoration,
  ViewUpdate, WidgetType, EditorView,
} from '@codemirror/view';
import { RangeSetBuilder } from '@codemirror/state';

interface HexColorPreviewSettings {
  // Hex codes (without #) that never get a swatch, e.g. tags like #facade.
  // Matched against the whole code, so "facade" does not block #facade00.
  ignored: string[];
}

const DEFAULT_SETTINGS: HexColorPreviewSettings = {
  ignored: [],
};

// Only 6- and 8-digit codes; 3/4-digit shorthand collides with tags like #cc0 and numbers like #2001.
const HEX = '[0-9a-fA-F]{8}|[0-9a-fA-F]{6}';

// Matches optional backslash escape + # + 6/8 hex digits.
// 8-digit alternative listed first so #ff000000 matches as 8-digit, not 6-digit.
// Not preceded by a word char, & or / (mid-word, HTML entities like &#123;, URL fragments),
// and not followed by a word char, - or / (longer tags like #cc0-project or #cafe/menu).
const HEX_RE = new RegExp(`(?<![\\p{L}\\p{N}_&/])\\\\?#(${HEX})(?![\\p{L}\\p{N}_\\-/])`, 'gu');

// Matches a hex color in rendered code spans (backslash already consumed by Obsidian).
const HEX_INLINE = new RegExp(`(?<![\\p{L}\\p{N}_&/])#(${HEX})(?![\\p{L}\\p{N}_\\-/])`, 'u');

// Rendered tags must be a hex code and nothing else.
const HEX_TAG = new RegExp(`^#(${HEX})$`);

class SwatchWidget extends WidgetType {
  constructor(readonly hex: string) { super(); }

  eq(other: SwatchWidget): boolean {
    return this.hex === other.hex;
  }

  toDOM(): HTMLElement {
    const el = document.createElement('span');
    el.className = 'hex-color-swatch';
    el.style.setProperty('--swatch-color', this.hex);
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  ignoreEvent(): boolean { return true; }
}

function buildDecos(view: EditorView, ignored: Set<string>): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to);
    HEX_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = HEX_RE.exec(text)) !== null) {
      if (ignored.has(m[1].toLowerCase())) continue;
      const hex = '#' + m[1];
      const pos = from + m.index;
      builder.add(pos, pos, Decoration.widget({
        widget: new SwatchWidget(hex),
        side: -1,
      }));
    }
  }
  return builder.finish();
}

function swatchViewPlugin(ignored: Set<string>) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = buildDecos(view, ignored);
      }

      update(update: ViewUpdate) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = buildDecos(update.view, ignored);
        }
      }
    },
    { decorations: (v) => v.decorations },
  );
}

function insertSwatch(hex: string, target: Element, position: InsertPosition) {
  const swatch = document.createElement('span');
  swatch.className = 'hex-color-swatch';
  swatch.style.setProperty('--swatch-color', hex);
  swatch.setAttribute('aria-hidden', 'true');
  target.insertAdjacentElement(position, swatch);
}

export default class HexColorPreviewPlugin extends Plugin {
  settings: HexColorPreviewSettings;
  ignored = new Set<string>();
  // Mutated in place and passed to updateOptions() so editors pick up setting changes.
  editorExtensions: Extension[] = [];

  async onload() {
    await this.loadSettings();
    this.addSettingTab(new HexColorPreviewSettingTab(this.app, this));

    this.editorExtensions.push(swatchViewPlugin(this.ignored));
    this.registerEditorExtension(this.editorExtensions);

    this.registerMarkdownPostProcessor((el) => {
      // Inline code spans: e.g. `#ff0000`
      el.querySelectorAll('code').forEach((code) => {
        const text = code.textContent ?? '';
        const m = HEX_INLINE.exec(text);
        if (m && !this.ignored.has(m[1].toLowerCase())) insertSwatch('#' + m[1], code, 'beforebegin');
      });

      // Tag links: Obsidian renders bare #rrggbb as <a class="tag">#rrggbb</a>
      el.querySelectorAll('a.tag').forEach((tag) => {
        const text = tag.textContent ?? '';
        const m = HEX_TAG.exec(text);
        if (m && !this.ignored.has(m[1].toLowerCase())) insertSwatch('#' + m[1], tag, 'beforebegin');
      });
    });
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    this.syncIgnored();
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.syncIgnored();
    // Rebuild the editor plugin so open editors re-decorate with the new list.
    this.editorExtensions.length = 0;
    this.editorExtensions.push(swatchViewPlugin(this.ignored));
    this.app.workspace.updateOptions();
  }

  syncIgnored() {
    this.ignored.clear();
    for (const code of this.settings.ignored) this.ignored.add(code.toLowerCase());
  }
}

class HexColorPreviewSettingTab extends PluginSettingTab {
  constructor(app: App, readonly plugin: HexColorPreviewPlugin) { super(app, plugin); }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName('Ignored codes')
      .setDesc('Hex codes that never get a swatch, one per line (e.g. facade for a #facade tag). '
        + 'Matches the whole code only, so facade does not block #facade00. '
        + 'Reading view updates the next time a note is rendered.')
      .addTextArea((text) => {
        text.inputEl.rows = 6;
        text
          .setValue(this.plugin.settings.ignored.join('\n'))
          .onChange(async (value) => {
            this.plugin.settings.ignored = value
              .split(/[\s,]+/)
              .map((s) => s.replace(/^#/, '').trim())
              .filter((s) => /^[0-9a-fA-F]+$/.test(s));
            await this.plugin.saveSettings();
          });
      });
  }
}

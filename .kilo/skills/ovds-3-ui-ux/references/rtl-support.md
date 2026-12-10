# RTL (Right-to-Left) Support

## Concept
Full layout mirroring for RTL languages (Arabic, Hebrew, Urdu, etc.) so native RTL users are never forced to read text or navigate in the wrong direction.

## Tailwind RTL Variant
Tailwind CSS supports RTL via the `rtl:` variant. No separate stylesheets needed.

```html
<!-- Set dir on the root element -->
<html dir="rtl" lang="ar">
```

```tsx
// In OVDS: set dir dynamically based on active language
document.documentElement.dir = isRtl(i18n.language) ? 'rtl' : 'ltr';
```

## RTL Language Detection

```ts
const RTL_LANGS = ['ar', 'he', 'fa', 'ur', 'ku', 'yi'];

export function isRtl(lang: string): boolean {
  return RTL_LANGS.some(code => lang.startsWith(code));
}
```

## Common RTL Tailwind Patterns

| LTR pattern | RTL equivalent | Combined |
|-------------|---------------|---------|
| `pl-4` | `pr-4` | `ltr:pl-4 rtl:pr-4` or just `ps-4` |
| `pr-4` | `pl-4` | `pe-4` |
| `ml-auto` | `mr-auto` | `ms-auto` |
| `mr-auto` | `ml-auto` | `me-auto` |
| `text-left` | `text-right` | `text-start` |
| `text-right` | `text-left` | `text-end` |
| `rounded-l-xl` | `rounded-r-xl` | `rounded-s-xl` |
| `rounded-r-xl` | `rounded-l-xl` | `rounded-e-xl` |
| `border-l` | `border-r` | `border-s` |
| `border-r` | `border-l` | `border-e` |

**Prefer logical properties** (`ps`, `pe`, `ms`, `me`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-s`, `rounded-e`) over physical ones (`pl`, `pr`, `ml`, `mr`, `text-left`, `text-right`).

## Icons that need mirroring in RTL
Some directional icons should flip in RTL:
```tsx
// ✅ Mirror chevrons and arrows in RTL
<ChevronRight className="rtl:scale-x-[-1]" />
<ArrowRight   className="rtl:scale-x-[-1]" />
<ArrowLeft    className="rtl:scale-x-[-1]" />

// ✅ Sidebar toggle
<PanelLeft    className="rtl:scale-x-[-1]" />
```

Non-directional icons (star, gear, user, bell) should **not** be mirrored.

## Layout Changes in RTL

### Sidebar (switches to right side)
```tsx
// The main layout shifts sidebar to the right in RTL
<div className="flex ltr:flex-row rtl:flex-row-reverse">
  <aside className="w-56 border-e border-slate-200">...</aside>
  <main className="flex-1">...</main>
</div>
```

### Wizard stepper (side switches)
In RTL, the left-rail vertical stepper moves to the right:
```tsx
<div className="flex ltr:flex-row rtl:flex-row-reverse">
  <aside className="hidden md:flex border-e ltr:border-r rtl:border-l">
    <WizardStepper ... />
  </aside>
  <main>...</main>
</div>
```

## Testing RTL
1. Set `<html dir="rtl">` in DevTools
2. Check all flex/grid containers, padding, borders, and icon directions
3. Verify no hardcoded `left`/`right` positioning (use `start`/`end`)
4. Check that forms and inputs align correctly
5. Verify dropdowns open in the correct direction (Radix UI handles this automatically)

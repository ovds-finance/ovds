# Options Menu — Row-Level Actions

## Concept
Each row in list pages exposes quick-action buttons on hover, with a `⋯` overflow menu for less-common actions. Eliminates the need to navigate to the detail page for routine operations.

## Ovds 3.0 Standard: 4 visible slots
1. **View** (eye icon) — opens detail/slider
2. **Edit** (pencil icon) — opens edit form
3. **Duplicate** (copy icon) — optional, context-dependent
4. **⋯ More** — dropdown menu with extended actions

## Dropdown Items by Document Type

| Document | ⋯ Dropdown options |
|----------|-------------------|
| Invoice  | Print, Download PDF, Share Link, Send via Email, Cancel, Delete |
| Bill     | Print, Download PDF, Share Link, Send via Email, Cancel, Delete |
| Transaction | Connect, Print, Download PDF, Share Link, Send via Email, Delete |
| Transfer | Print, Download PDF, Delete |

## OVDS Implementation

```tsx
import { Eye, Pencil, Copy, MoreHorizontal, Printer, Download, Link2, Mail, XCircle, Trash2 } from 'lucide-react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';

interface RowActionsProps {
  onView: () => void;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onPrint?: () => void;
  onDownloadPdf?: () => void;
  onShareLink?: () => void;
  onSendEmail?: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
  onConnect?: () => void;  // transactions only
}

export const RowActions: React.FC<RowActionsProps> = (props) => (
  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
    {/* Primary quick actions */}
    <IconButton onClick={props.onView}      icon={<Eye size={14} />}    label="View" />
    {props.onEdit      && <IconButton onClick={props.onEdit}      icon={<Pencil size={14} />}  label="Edit" />}
    {props.onDuplicate && <IconButton onClick={props.onDuplicate} icon={<Copy size={14} />}    label="Duplicate" />}

    {/* ⋯ Overflow menu */}
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
          aria-label="More actions"
        >
          <MoreHorizontal size={14} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-[160px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-1 space-y-0.5"
        >
          {props.onConnect && (
            <DropdownItem onClick={props.onConnect} icon={<Link2 size={13} />} label="Connect" />
          )}
          {props.onPrint && (
            <DropdownItem onClick={props.onPrint} icon={<Printer size={13} />} label="Print" />
          )}
          {props.onDownloadPdf && (
            <DropdownItem onClick={props.onDownloadPdf} icon={<Download size={13} />} label="Download PDF" />
          )}
          {props.onShareLink && (
            <DropdownItem onClick={props.onShareLink} icon={<Link2 size={13} />} label="Share Link" />
          )}
          {props.onSendEmail && (
            <DropdownItem onClick={props.onSendEmail} icon={<Mail size={13} />} label="Send via Email" />
          )}

          {/* Destructive section */}
          {(props.onCancel || props.onDelete) && (
            <DropdownMenu.Separator className="my-1 border-t border-slate-100 dark:border-slate-700" />
          )}
          {props.onCancel && (
            <DropdownItem onClick={props.onCancel} icon={<XCircle size={13} />} label="Cancel" destructive />
          )}
          {props.onDelete && (
            <DropdownItem onClick={props.onDelete} icon={<Trash2 size={13} />} label="Delete" destructive />
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  </div>
);

// Helper components
const IconButton: React.FC<{ onClick: () => void; icon: React.ReactNode; label: string }> = ({ onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
  >
    {icon}
  </button>
);

const DropdownItem: React.FC<{
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  destructive?: boolean;
}> = ({ onClick, icon, label, destructive }) => (
  <DropdownMenu.Item
    onClick={onClick}
    className={[
      'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer outline-none select-none transition-colors',
      destructive
        ? 'text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 focus:bg-rose-50'
        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 focus:bg-slate-50',
    ].join(' ')}
  >
    {icon}
    {label}
  </DropdownMenu.Item>
);
```

## Row wrapper (enables group-hover)

```tsx
<div className="group relative flex items-center gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
  {/* Row data columns */}
  ...
  {/* Actions — far right, hidden until hover */}
  <RowActions onView={...} onEdit={...} onDelete={...} />
</div>
```

## Keyboard Accessibility
- `⋯` button is reachable by keyboard Tab
- Dropdown opens on Enter/Space
- Arrow keys navigate items
- Escape closes the menu
- All of this comes for free from Radix `DropdownMenu`

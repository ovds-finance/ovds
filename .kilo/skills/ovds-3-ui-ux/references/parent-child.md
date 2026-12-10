# Parent-Child Categories

## Concept
Organize income, expenses, inventory items, and assets into a two-level hierarchy: **Category → Subcategory**.
Subcategory-level filtering enables granular reports and insights that flat categories can't provide.

## Use Cases
- Expenses: `Operations > Office Supplies`, `Operations > Utilities`, `Marketing > Events`
- Income: `Sales > Product Sales`, `Sales > Service Revenue`
- Inventory: `Electronics > Laptops`, `Electronics > Phones`
- Assets: `Fixed Assets > Vehicles`, `Fixed Assets > Equipment`

## Data Model

```ts
interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense' | 'item' | 'asset' | 'other';
  parentId: string | null;  // null = root category
  color?: string;
  icon?: string;
  children?: Category[];    // populated when fetched with relations
}
```

## Prisma Schema (reference)

```prisma
model Category {
  id       String     @id @default(cuid())
  name     String
  type     String
  parentId String?
  parent   Category?  @relation("CategoryChildren", fields: [parentId], references: [id])
  children Category[] @relation("CategoryChildren")
  companyId String
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
}
```

## Tree Select Component

```tsx
interface CategorySelectProps {
  value: string;
  onChange: (id: string) => void;
  categories: Category[];  // flat list with parentId references
  placeholder?: string;
}

export const CategoryTreeSelect: React.FC<CategorySelectProps> = ({
  value, onChange, categories, placeholder = 'Select category'
}) => {
  // Build tree from flat list
  const roots = categories.filter(c => !c.parentId);

  return (
    <div className="relative">
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm appearance-none"
      >
        <option value="">{placeholder}</option>
        {roots.map(root => (
          <optgroup key={root.id} label={root.name}>
            <option value={root.id}>{root.name}</option>
            {categories
              .filter(c => c.parentId === root.id)
              .map(child => (
                <option key={child.id} value={child.id}>
                  &nbsp;&nbsp;↳ {child.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </div>
  );
};
```

## Category Tree Display (settings page)

```tsx
const CategoryTree: React.FC<{ roots: Category[] }> = ({ roots }) => (
  <div className="space-y-1">
    {roots.map(root => (
      <div key={root.id}>
        {/* Parent row */}
        <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 group">
          <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: root.color ?? 'var(--pro-azure-50)' }}>
            <FolderOpen size={13} className="text-[var(--pro-azure-text)]" />
          </div>
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{root.name}</span>
          <span className="ml-auto text-xs text-slate-400">{root.children?.length ?? 0} subcategories</span>
          <AddSubcategoryButton parentId={root.id} />
        </div>

        {/* Children */}
        {root.children?.map(child => (
          <div key={child.id} className="flex items-center gap-3 px-4 py-2 ml-8 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 group">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
            <span className="text-sm text-slate-600 dark:text-slate-300">{child.name}</span>
          </div>
        ))}
      </div>
    ))}
  </div>
);
```

## Reporting with Subcategories
When generating reports, allow drilling down:
- Top-level view: grouped by parent category
- Drill-down: expand to see subcategory breakdown
- Filter: `categoryId` can be a parent (includes all children) or a specific child

```ts
// Backend service — include children in category filter
async getTransactionsByCategory(categoryId: string) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    include: { children: true }
  });
  const ids = [categoryId, ...(category?.children.map(c => c.id) ?? [])];
  return prisma.transaction.findMany({
    where: { categoryId: { in: ids } }
  });
}
```

## Depth Limit
Ovds 3.0 supports **2 levels** (parent + children). Do not allow grandchildren — this keeps the UI and query logic simple. Validate on create:

```ts
if (parentCategory?.parentId) {
  throw new BadRequestException('Cannot create a subcategory of a subcategory');
}
```

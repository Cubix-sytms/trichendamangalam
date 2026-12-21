# Cave Entry — Angular 17 standalone component

This replaces only the right-hand workspace contents from your second screenshot. The left-hand blue temple management panel stays in its existing parent component.

Copy the three `cave-entry.component.*` files to `src/app/cave-entry/`.

In the **standalone** parent component:

```ts
import { CaveEntryComponent } from './cave-entry/cave-entry.component';
// Add CaveEntryComponent to the parent's `imports: []` array.
```

Replace the right side's module-selection markup with:

```html
<app-cave-entry (closeForm)="showCaveEntry = false"></app-cave-entry>
```

If the parent does not have `showCaveEntry`, replace the event binding with your existing navigation handler, e.g. `(closeForm)="goBack()"`, or remove `(closeForm)` to keep the form in place. Parent integration depends on your existing template and routing.

For an NgModule-based parent, import `CaveEntryComponent` in that NgModule's `imports` array; the component itself stays standalone.

**Storage:** This is a working browser-only demo using localStorage. It does NOT share bills across counters, does not allocate safe global bill numbers, and should NOT be used in production without a server API/database. Replace getRecords/storeRecords/nextBillNo and the save/search/remove methods with authenticated .NET API requests that enforce server-side bill-number uniqueness and access control.

**Count 1 and Count 2:** The old screenshot has two numeric boxes under `NOS` with no visible individual labels. They are shown as `Count 1` and `Count 2` here so no unsupported adult/child meaning or ticket rate is assumed. Amount is entered manually because no price/rate rules were supplied.

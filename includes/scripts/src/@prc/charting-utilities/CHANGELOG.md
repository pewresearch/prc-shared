# @prc/charting-utilities

## 3.21.3

### Patch Changes

- 96ac053: Charts are easier to reach with a screen reader. The default chart label names the chart type and title and says where the full data is, following the W3C guidance for complex images. Author-written alt text still wins. The Chart and Data buttons announce which one is selected, opening Data moves focus to the table, and the table has a caption from the chart title. Keyboard focus on a data point still opens its tooltip, and screen readers now read that tooltip aloud. A skip link, shown only when focused, jumps past the data points to the Chart and Data buttons. Chart markdown for agents now leaves out hidden table columns, the same as the CSV download.
- 419745f: Dark-mode styles now follow the site's dark-mode toggle, not only the visitor's OS setting. Before, a visitor with a dark OS who chose light mode still saw dark quiz answers, dark-mode icons, carets, logos, menus, the help center panel, and print view buttons. The toggle now marks the page with `data-color-scheme`, applies the stored choice before first paint, and the editor's Dark Mode Preview does the same in the canvas. World maps and the network diagram also follow the toggle. The print view's dark backdrop no longer turns white once pagination finishes.

## 3.21.2

### Patch Changes

- 84e74e6: Prevent `TypeError: Cannot read properties of undefined (reading 'match')` and color-slot drift when styling a series whose category index exceeds the active template palette length.

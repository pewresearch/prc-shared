# @prc/training

## 1.1.0

### Minor Changes

- a96eb40: Training steps and help tips can point at stable training anchors instead of CSS selectors. `@prc/training` adds `TrainingAnchor` and `useTrainingAnchor( id )`, and a new `anchor` field on steps, help tips, `clickOnNext`, and `clickOnBack`. The anchor resolves first, in the admin page and in the editor canvas, and the selector is the fallback. A development build logs a warning when a step's target never resolves. `useTargetAnchor` is renamed to `usePopoverAnchor`.

    The Chart Builder training module and the data table help tip now use anchors that the chart wizard renders, so a class name change in the wizard does not break the training. The Save step keeps a selector because the save button is core editor markup.

    The DataViews first-visit tour and the Email Builder campaign module also move to anchors. Steps on markup that `@wordpress/dataviews` or the core editor renders (View options, Add filter, the filter bar, Publish) keep selectors.

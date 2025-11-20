# Plugin Testing Checklist

## Before Testing

- [ ] Run `build.bat` or `npm run build`
- [ ] Verify `code.js` file exists and is not empty
- [ ] Open Figma **Desktop** app (not browser)
- [ ] Import plugin from manifest.json

## Test 1: Basic Loading

- [ ] Plugin window opens (480x750px)
- [ ] Header shows "Image Compressor Pro"
- [ ] "Scan Project" button is visible
- [ ] Empty state shows "No images yet"
- [ ] Check console (Ctrl+Shift+I): Should see "Image Compressor Pro initialized"
- [ ] Figma notification: "Image Compressor loaded! Click 'Scan Project' to begin."

## Test 2: Scanning

Create test file:
1. Add a rectangle to canvas
2. Add an image fill (use any image)
3. Run the plugin
4. Click "Scan Project"

Expected:
- [ ] Button text changes to "Scanning..."
- [ ] Spinner appears
- [ ] Console log: "Scan button clicked"
- [ ] Console log: "Scan message sent to plugin backend"
- [ ] Console log: "📸 Starting scan..."
- [ ] Console log: "Found X images"
- [ ] Image appears in grid view
- [ ] Stats show: "1 Images" and file size
- [ ] Scan button resets to "Scan Project"

## Test 3: Selection

- [ ] Click on an image card - should highlight with blue border
- [ ] Selection stats appear at bottom
- [ ] "Download ZIP" button enabled
- [ ] "Compress in Figma" button enabled
- [ ] Click again to deselect - buttons should disable

## Test 4: Import Images

- [ ] Click "Import" button
- [ ] Select 1-3 image files from your computer
- [ ] Images appear in the grid
- [ ] Images are auto-selected (blue border)
- [ ] Stats update correctly

## Test 5: Download ZIP

With images selected:
- [ ] Click "Download ZIP"
- [ ] Progress bar appears
- [ ] Console logs compression progress
- [ ] ZIP file downloads automatically
- [ ] Success modal appears with before/after stats
- [ ] "Buy me a coffee" link works
- [ ] Close modal works

## Test 6: Compress in Figma

With Figma images selected (not imported):
- [ ] Click "Compress in Figma"
- [ ] Progress bar appears
- [ ] Figma notification: "Compressed X instances"
- [ ] Success modal shows savings
- [ ] Original image in Figma is replaced
- [ ] Re-scan shows smaller file size

## Test 7: Compression Levels

- [ ] Select "Low" - label changes
- [ ] Select "Medium" - label changes
- [ ] Select "High" - label changes
- [ ] Compression results differ based on level

## Test 8: Search & Filters

- [ ] Type in search box
- [ ] Only matching images shown
- [ ] Clear search - all images return
- [ ] Switch to list view (icon button)
- [ ] Switch back to grid view

## Test 9: Edge Cases

- [ ] Scan empty page → "No images found" notification
- [ ] Select all, then reset → Everything clears
- [ ] Scan page with 50+ images → Should work without timeout
- [ ] Import very large image (20MB+) → Should compress significantly

## Test 10: Error Handling

- [ ] Disconnect internet → CDN warning (check console)
- [ ] Try to compress with nothing selected → Buttons stay disabled
- [ ] Refresh plugin (Ctrl+Alt+P, Enter) → State resets

## Console Check

Open Developer Console (Ctrl+Shift+I in plugin window):

Expected logs:
```
Image Compressor Pro initialized with JSZip support
Scan button clicked
Scan message sent to plugin backend
Received message from plugin: images-found
Found X images
Compressing image.jpg...
```

No errors should appear in red.

## Figma Console Check

Menu: Plugins → Development → Open Console

Expected logs:
```
🚀 Image Compressor Plugin - Backend Initialized
📸 Starting scan...
Found X nodes with images to process
✅ Scan complete. Sending X unique images.
```

## Known Limitations

- ✅ Only scans **current page** (not whole file)
- ✅ Only works with **image fills** (not placed images)
- ✅ Imported images can only be downloaded, not replaced in Figma
- ✅ Requires internet for Tailwind CSS and JSZip CDN

## If Something Doesn't Work

1. Check both consoles for errors
2. Rebuild: `npm run build`
3. Reload plugin: Ctrl+Alt+P, Enter
4. Restart Figma Desktop
5. Check README.md for troubleshooting

## Performance Benchmarks

- 10 images: ~3-5 seconds
- 50 images: ~15-20 seconds
- 100+ images: ~30-40 seconds

Progress bar should update throughout.

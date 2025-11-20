# Image Compressor Pro - Figma Plugin

## 🚨 QUICK FIX - Plugin Not Working?

### Step 1: Build the Plugin

Double-click `build.bat` OR run in terminal:

```bash
npm install
npm run build
```

### Step 2: Load in Figma

1. Open **Figma Desktop** (not browser)
2. Go to **Plugins → Development → Import plugin from manifest**
3. Select `manifest.json` from this folder
4. Run the plugin

### Step 3: Test It

1. Create a simple rectangle in Figma
2. Add an image fill to it
3. Run the plugin
4. Click "Scan Project"
5. You should see your image appear

---

## Common Issues & Fixes

### ❌ "No images found"
- **Fix**: Make sure you're on a page with images
- The plugin only scans the **current page**, not the entire file
- Images must be used as **fills** (not just placed images)

### ❌ Plugin window is blank
- **Fix**: Rebuild the plugin (`npm run build`)
- Check browser console (Ctrl+Shift+I in Figma Desktop)
- Make sure internet is connected (needs CDN for Tailwind/JSZip)

### ❌ "Compress & Replace" button disabled
- **Fix**: This only works for images that are IN Figma
- Imported images can only be downloaded, not replaced

### ❌ Compression not visible
- **Fix**: Check the success modal that shows before/after size
- Re-scan the project to see updated sizes
- Figma caches images, so you may need to restart Figma

---

## How It Works

1. **Scan Project** - Finds all images on current page
2. **Select Images** - Click images to select them
3. **Compression Level** - Choose Low/Medium/High compression
4. **Download ZIP** - Downloads compressed images as .zip
5. **Compress in Figma** - Replaces original images in Figma

---

## For Users Not Engaging

If people aren't using your plugin, consider:

### Improve Discovery
- Better plugin name/description in Figma Community
- Add preview images/GIFs showing it in action
- Add keywords: "optimize", "compress", "reduce file size"

### Better UX
- Show estimated savings BEFORE compression
- Add a "one-click compress all" option
- Show notification with results

### Marketing
- Post on Twitter/Reddit with before/after examples
- Create a quick demo video
- Highlight the file size savings prominently

---

## Development

Watch mode for auto-rebuild:
```bash
npm run watch
```

Test locally:
1. Make changes to code.ts or ui.html
2. Run `npm run build`
3. In Figma: Plugins → Development → Reload plugin (Ctrl+Alt+P then Enter)

---

## Need Help?

Check Figma console logs:
- In plugin window: Right-click → Inspect Element
- Backend logs: Plugins → Development → Open Console

If issues persist, check:
- Node.js is installed (v14+)
- NPM packages installed correctly
- manifest.json is valid JSON
- code.js exists after build

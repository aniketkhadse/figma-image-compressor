"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
console.log("🚀 Image Compressor Plugin - Backend Initialized");
// Show plugin UI
figma.showUI(__html__, {
    width: 480,
    height: 750,
    themeColors: true
});
// Notify user plugin is ready
figma.notify('Image Compressor loaded! Click "Scan Project" to begin.');
let uniqueImagesMap = new Map();
// ===== UTILITY FUNCTIONS =====
function getNodePath(node) {
    const path = [];
    let currentNode = node;
    while (currentNode && currentNode.parent && currentNode.parent.type !== 'DOCUMENT') {
        path.push(currentNode.name);
        currentNode = currentNode.parent;
        if (currentNode.type === 'PAGE')
            break;
    }
    return path.reverse().join(' / ');
}
function detectImageFormat(bytes) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47)
        return 'PNG';
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF)
        return 'JPG';
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46)
        return 'WEBP';
    return 'PNG';
}
function generateThumbnail(node) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            // Smaller thumbnail size for faster scanning
            const thumbBytes = yield node.exportAsync({
                format: 'JPG',
                constraint: { type: 'WIDTH', value: 100 },
                contentsOnly: true
            });
            return `data:image/jpeg;base64,${figma.base64Encode(thumbBytes)}`;
        }
        catch (error) {
            return null;
        }
    });
}
// ===== CORE FUNCTIONS =====
function processImageNode(node) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const path = getNodePath(node);
            for (const fill of node.fills) {
                if (fill.type === 'IMAGE' && fill.imageHash) {
                    const hash = fill.imageHash;
                    // If already exists, just update reference (Fast path)
                    if (uniqueImagesMap.has(hash)) {
                        const existing = uniqueImagesMap.get(hash);
                        if (existing) {
                            existing.nodeIds.push(node.id);
                            if (path.length < existing.location.length)
                                existing.location = path;
                        }
                        continue;
                    }
                    const image = figma.getImageByHash(hash);
                    if (!image)
                        continue;
                    const [imageSize, bytes] = yield Promise.all([
                        image.getSizeAsync(),
                        image.getBytesAsync()
                    ]);
                    const imageData = {
                        id: hash,
                        name: node.name,
                        size: bytes.length,
                        width: imageSize.width,
                        height: imageSize.height,
                        format: detectImageFormat(bytes),
                        location: path,
                        nodeIds: [node.id],
                        hash: hash,
                        thumbnail: yield generateThumbnail(node)
                    };
                    uniqueImagesMap.set(hash, imageData);
                }
            }
        }
        catch (e) {
            console.error("Error processing node", node.name, e);
        }
    });
}
// ===== FIXED SCANNING LOGIC (CHUNKING) =====
function scanProject() {
    return __awaiter(this, void 0, void 0, function* () {
        console.log("📸 Starting scan...");
        uniqueImagesMap.clear();
        // 1. Load all pages first
        yield figma.loadAllPagesAsync();
        // 2. Find all nodes across ALL pages
        const allNodes = [];
        for (const page of figma.root.children) {
            const pageNodes = page.findAll(node => {
                if ('fills' in node && Array.isArray(node.fills)) {
                    return node.fills.some(fill => fill.type === 'IMAGE' && fill.imageHash);
                }
                return false;
            });
            allNodes.push(...pageNodes);
        }
        const total = allNodes.length;
        console.log(`Found ${total} nodes with images to process across ${figma.root.children.length} pages`);
        if (total === 0) {
            figma.ui.postMessage({
                type: 'images-found',
                images: []
            });
            figma.notify('No images found in document');
            return;
        }
        // 2. PROCESS IN CHUNKS to avoid timeouts
        const BATCH_SIZE = 30; // Process 30 images at a time
        for (let i = 0; i < total; i += BATCH_SIZE) {
            const batch = allNodes.slice(i, i + BATCH_SIZE);
            // Process batch in parallel
            yield Promise.all(batch.map(node => processImageNode(node)));
            // Send progress update
            const progress = Math.round(((i + batch.length) / total) * 100);
            figma.ui.postMessage({ type: 'scan-progress', progress });
            // IMPORTANT: Pause for 100ms to let the event loop breathe
            yield new Promise(resolve => setTimeout(resolve, 100));
        }
        // 3. Send final results
        const imagesArray = Array.from(uniqueImagesMap.values());
        console.log(`✅ Scan complete. Sending ${imagesArray.length} unique images.`);
        figma.ui.postMessage({
            type: 'images-found',
            images: imagesArray
        });
    });
}
// ... (The rest of your replace/export logic remains the same) ...
function replaceImageInFigma(originalHash, compressedBytes) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const imageData = uniqueImagesMap.get(originalHash);
            if (!imageData)
                throw new Error("Image data not found");
            const newImage = figma.createImage(compressedBytes);
            const newHash = newImage.hash;
            let replaceCount = 0;
            // Iterate backwards to safely remove if needed
            for (let i = imageData.nodeIds.length - 1; i >= 0; i--) {
                const nodeId = imageData.nodeIds[i];
                const node = figma.getNodeById(nodeId);
                if (node && 'fills' in node && Array.isArray(node.fills)) {
                    const newFills = node.fills.map(fill => {
                        if (fill.type === 'IMAGE' && fill.imageHash === originalHash) {
                            replaceCount++;
                            return Object.assign(Object.assign({}, fill), { imageHash: newHash });
                        }
                        return fill;
                    });
                    node.fills = newFills;
                }
                else {
                    imageData.nodeIds.splice(i, 1);
                }
            }
            imageData.hash = newHash;
            imageData.id = newHash;
            imageData.size = compressedBytes.length;
            uniqueImagesMap.delete(originalHash);
            uniqueImagesMap.set(newHash, imageData);
            figma.notify(`Compressed ${replaceCount} instances`);
            figma.ui.postMessage({
                type: 'image-replaced',
                oldHash: originalHash,
                newImage: imageData
            });
        }
        catch (error) {
            console.error(error);
            figma.ui.postMessage({ type: 'image-replaced', oldHash: originalHash, error: true });
        }
    });
}
function exportImages(imageIds) {
    return __awaiter(this, void 0, void 0, function* () {
        const exportData = [];
        for (const hash of imageIds) {
            const img = uniqueImagesMap.get(hash);
            if (img) {
                const image = figma.getImageByHash(hash);
                if (image) {
                    const bytes = yield image.getBytesAsync();
                    exportData.push({
                        id: hash,
                        name: img.name,
                        bytes: Array.from(bytes),
                        format: img.format
                    });
                }
            }
        }
        figma.ui.postMessage({ type: 'export-ready', images: exportData });
    });
}
function getImageBytes(imageId) {
    return __awaiter(this, void 0, void 0, function* () {
        const image = figma.getImageByHash(imageId);
        if (image) {
            const bytes = yield image.getBytesAsync();
            figma.ui.postMessage({
                type: 'image-bytes-response',
                imageId,
                imageBytes: Array.from(bytes),
                format: detectImageFormat(bytes)
            });
        }
    });
}
figma.ui.onmessage = (msg) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (msg.type === 'scan-project')
            yield scanProject();
        if (msg.type === 'replace-image')
            yield replaceImageInFigma(msg.imageId, new Uint8Array(msg.compressedBytes));
        if (msg.type === 'export-images')
            yield exportImages(msg.imageIds);
        if (msg.type === 'get-image-bytes')
            yield getImageBytes(msg.imageId);
        if (msg.type === 'reset-plugin') {
            uniqueImagesMap.clear();
            figma.notify('Plugin reset successfully');
        }
    }
    catch (error) {
        console.error('Plugin error:', error);
        figma.notify('❌ Error: ' + (error instanceof Error ? error.message : 'Unknown error'), { error: true });
        figma.ui.postMessage({ type: 'error', message: String(error) });
    }
});

console.log("🚀 Image Compressor Plugin - Backend Initialized");

// Show plugin UI
figma.showUI(__html__, {
    width: 480,
    height: 750,
    themeColors: true
});

// Notify user plugin is ready
figma.notify('Image Compressor loaded! Click "Scan Project" to begin.');

// ===== DATA STORAGE =====
interface ImageData {
    id: string;
    name: string;
    size: number;
    width: number;
    height: number;
    format: string;
    location: string;
    nodeIds: string[];
    hash: string;
    thumbnail: string | null;
}

let uniqueImagesMap = new Map<string, ImageData>();

// ===== UTILITY FUNCTIONS =====

function getNodePath(node: SceneNode): string {
    const path: string[] = [];
    let currentNode: BaseNode | null = node;

    while (currentNode && currentNode.parent && currentNode.parent.type !== 'DOCUMENT') {
        path.push(currentNode.name);
        currentNode = currentNode.parent;
        if (currentNode.type === 'PAGE') break;
    }
    return path.reverse().join(' / ');
}

function detectImageFormat(bytes: Uint8Array): string {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'PNG';
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'JPG';
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return 'WEBP';
    return 'PNG';
}

async function generateThumbnail(node: SceneNode): Promise<string | null> {
    try {
        // Smaller thumbnail size for faster scanning
        const thumbBytes = await node.exportAsync({
            format: 'JPG',
            constraint: { type: 'WIDTH', value: 100 },
            contentsOnly: true
        });
        return `data:image/jpeg;base64,${figma.base64Encode(thumbBytes)}`;
    } catch (error) {
        return null;
    }
}

// ===== CORE FUNCTIONS =====

async function processImageNode(node: SceneNode & { fills: readonly Paint[] }): Promise<void> {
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
                        if (path.length < existing.location.length) existing.location = path;
                    }
                    continue;
                }

                const image = figma.getImageByHash(hash);
                if (!image) continue;

                const [imageSize, bytes] = await Promise.all([
                    image.getSizeAsync(),
                    image.getBytesAsync()
                ]);

                const imageData: ImageData = {
                    id: hash,
                    name: node.name,
                    size: bytes.length,
                    width: imageSize.width,
                    height: imageSize.height,
                    format: detectImageFormat(bytes),
                    location: path,
                    nodeIds: [node.id],
                    hash: hash,
                    thumbnail: await generateThumbnail(node)
                };

                uniqueImagesMap.set(hash, imageData);
            }
        }
    } catch (e) {
        console.error("Error processing node", node.name, e);
    }
}

// ===== FIXED SCANNING LOGIC (CHUNKING) =====
async function scanProject(): Promise<void> {
    console.log("📸 Starting scan...");
    uniqueImagesMap.clear();

    // 1. Load all pages first
    await figma.loadAllPagesAsync();

    // 2. Find all nodes across ALL pages
    const allNodes: (SceneNode & { fills: readonly Paint[] })[] = [];
    
    for (const page of figma.root.children) {
        const pageNodes = page.findAll(node => {
            if ('fills' in node && Array.isArray(node.fills)) {
                return (node.fills as readonly Paint[]).some(fill => fill.type === 'IMAGE' && fill.imageHash);
            }
            return false;
        }) as (SceneNode & { fills: readonly Paint[] })[];
        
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
        await Promise.all(batch.map(node => processImageNode(node)));
        
        // Send progress update
        const progress = Math.round(((i + batch.length) / total) * 100);
        figma.ui.postMessage({ type: 'scan-progress', progress });

        // IMPORTANT: Pause for 100ms to let the event loop breathe
        await new Promise(resolve => setTimeout(resolve, 100));
    }

    // 3. Send final results
    const imagesArray = Array.from(uniqueImagesMap.values());
    console.log(`✅ Scan complete. Sending ${imagesArray.length} unique images.`);

    figma.ui.postMessage({
        type: 'images-found',
        images: imagesArray
    });
}

// ... (The rest of your replace/export logic remains the same) ...

async function replaceImageInFigma(originalHash: string, compressedBytes: Uint8Array): Promise<void> {
    try {
        const imageData = uniqueImagesMap.get(originalHash);
        if (!imageData) throw new Error("Image data not found");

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
                        return { ...fill, imageHash: newHash };
                    }
                    return fill;
                });
                node.fills = newFills;
            } else {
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
    } catch (error) {
        console.error(error);
        figma.ui.postMessage({ type: 'image-replaced', oldHash: originalHash, error: true });
    }
}

async function exportImages(imageIds: string[]) {
    const exportData = [];
    for (const hash of imageIds) {
        const img = uniqueImagesMap.get(hash);
        if (img) {
            const image = figma.getImageByHash(hash);
            if (image) {
                const bytes = await image.getBytesAsync();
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
}

async function getImageBytes(imageId: string) {
    const image = figma.getImageByHash(imageId);
    if (image) {
        const bytes = await image.getBytesAsync();
        figma.ui.postMessage({
            type: 'image-bytes-response',
            imageId,
            imageBytes: Array.from(bytes),
            format: detectImageFormat(bytes)
        });
    }
}

figma.ui.onmessage = async (msg) => {
    try {
        if (msg.type === 'scan-project') await scanProject();
        if (msg.type === 'replace-image') await replaceImageInFigma(msg.imageId, new Uint8Array(msg.compressedBytes));
        if (msg.type === 'export-images') await exportImages(msg.imageIds);
        if (msg.type === 'get-image-bytes') await getImageBytes(msg.imageId);
        if (msg.type === 'reset-plugin') {
            uniqueImagesMap.clear();
            figma.notify('Plugin reset successfully');
        }
    } catch (error) {
        console.error('Plugin error:', error);
        figma.notify('❌ Error: ' + (error instanceof Error ? error.message : 'Unknown error'), { error: true });
        figma.ui.postMessage({ type: 'error', message: String(error) });
    }
};
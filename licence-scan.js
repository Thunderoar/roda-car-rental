import { describeLicenceLayout, licenceClassTarget, licenceOcrLines, readLicenceFields } from './licence-layout.js?v=2';

const asset = name => new URL('ocr/' + name, import.meta.url).href;
let library;

function engine() {
    if (!library) {
        library = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = asset('tesseract.min.js');
            script.onload = () => resolve(window.Tesseract);
            script.onerror = () => {
                library = null;
                script.remove();
                reject(new Error('OCR could not load'));
            };
            document.head.append(script);
        });
    }
    return library;
}

export async function readLicencePhoto(photo, { signal, rotation = 0, onProgress = () => {} } = {}) {
    signal?.throwIfAborted();
    if (photo.size > 16 * 1024 * 1024 || (photo.type && !/^image\/(jpeg|png|webp)$/.test(photo.type))) {
        throw new Error('Unsupported photo');
    }
    const bitmap = await createImageBitmap(photo);
    const image = document.createElement('canvas');
    try {
        const scale = 1450 / Math.max(bitmap.width, bitmap.height);
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        const sideways = rotation % 180 !== 0;
        image.width = (sideways ? height : width) + 32;
        image.height = (sideways ? width : height) + 32;
        const context = image.getContext('2d', { alpha: false, willReadFrequently: true });
        context.fillStyle = '#fff';
        context.fillRect(0, 0, image.width, image.height);
        context.translate(image.width / 2, image.height / 2);
        context.rotate(rotation * Math.PI / 180);
        context.drawImage(bitmap, -width / 2, -height / 2, width, height);
    } finally {
        bitmap.close();
    }
    signal?.throwIfAborted();
    let worker;
    let rejectScan;
    const stopped = new Promise((_, reject) => { rejectScan = reject; });
    const abort = () => rejectScan(signal.reason);
    signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(() => rejectScan(new Error('OCR timed out')), 60000);
    let finished = false;
    try {
        const scan = async () => {
            const tesseract = await engine();
            if (finished) return {};
            worker = await tesseract.createWorker(['eng', 'msa'], 1, {
                workerPath: asset('worker.min.js'), corePath: asset('tesseract-core-lstm.js'),
                langPath: asset(''), workerBlobURL: false, errorHandler: rejectScan,
                logger: event => { if (event.status === 'recognizing text') onProgress(event.progress); }
            });
            if (finished) {
                await worker.terminate();
                return {};
            }
            const passes = [];
            async function recognise(canvas, mode, fullHeight = canvas.height) {
                signal?.throwIfAborted();
                await worker.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '240' });
                const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
                const rows = licenceOcrLines(data, canvas.width, fullHeight);
                passes.push({ rows, text: data.text, confidence: data.confidence });
                return describeLicenceLayout(rows);
            }

            const contrast = sharpen(image);
            const aspect = image.width / image.height;
            const stacked = aspect > .73 && aspect < .86 && hasCardSeam(image);
            const upper = stacked ? Math.round(image.height * .51) : image.height;
            const sparse = tesseract.PSM.SPARSE_TEXT;
            let base = await recognise(cropBottom(image, upper), sparse, image.height);
            let enhanced = await recognise(cropBottom(contrast, upper), sparse, image.height);
            if (stacked && !base.malaysian && !enhanced.malaysian) {
                base = await recognise(image, sparse);
                enhanced = base;
            }
            if (!base.malaysian && !enhanced.malaysian && (base.hasTitle || enhanced.hasTitle) && aspect > 1.25) {
                // On physical cards the issuer is printed beside the title, often over artwork.
                const issuer = document.createElement('canvas');
                const strip = [image.width * .67, image.height * .10, image.width * .20, image.height * .085];
                issuer.width = Math.round(strip[2] * 2) + 60;
                issuer.height = Math.round(strip[3] * 2) + 44;
                const ctx = issuer.getContext('2d', { alpha: false });
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, issuer.width, issuer.height);
                ctx.drawImage(image, ...strip, 30, 22, issuer.width - 60, issuer.height - 44);
                await worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.SINGLE_LINE, user_defined_dpi: '240' });
                const { data } = await worker.recognize(issuer);
                if (data.confidence >= 82 && /^MALAYSIA$/i.test(data.text.trim())) passes[0].issuer = 'MY';
            }
            const slip = [base, enhanced].find(layout => layout.renewal && layout.name && layout.identity);
            if (slip && !readLicenceFields(passes).driverName) {
                // Isolate the name column from the adjacent identity number and decorative print.
                const focus = document.createElement('canvas');
                focus.width = image.width;
                focus.height = image.height;
                const ctx = focus.getContext('2d', { alpha: false });
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, focus.width, focus.height);
                const left = Math.floor(Math.max(0, slip.name.x - .035) * image.width);
                const top = Math.floor(Math.max(0, slip.name.row.y - .035) * image.height);
                const wide = Math.floor((slip.identity.x - .02) * image.width) - left;
                const tall = Math.min(image.height - top, Math.ceil(image.height * .17));
                if (wide > 0 && tall > 0) ctx.drawImage(contrast, left, top, wide, tall, left, top, wide, tall);
                await recognise(focus, tesseract.PSM.SINGLE_BLOCK);
            }
            const fields = readLicenceFields(passes);
            const target = fields.country === 'MY' && !fields.licenceClass ? licenceClassTarget(passes) : null;
            if (target) {
                const crop = document.createElement('canvas');
                const size = [image.width * (target.right - target.left), image.height * (target.bottom - target.top)];
                crop.width = Math.round(size[0] * 2.5) + 44;
                crop.height = Math.round(size[1] * 2.5) + 32;
                const ctx = crop.getContext('2d', { alpha: false });
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, crop.width, crop.height);
                ctx.drawImage(contrast, image.width * target.left, image.height * target.top, ...size, 22, 16, crop.width - 44, crop.height - 32);
                signal?.throwIfAborted();
                await worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.SINGLE_LINE, user_defined_dpi: '240' });
                const { data } = await worker.recognize(crop);
                if (data.confidence >= 80 && target.matches(data.text)) fields.licenceClass = target.value;
            }
            return fields;
        };
        return await Promise.race([scan(), stopped]);
    } finally {
        finished = true;
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);
        await worker?.terminate();
    }
}

function sharpen(image) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { alpha: false });
    const pixels = image.getContext('2d').getImageData(0, 0, image.width, image.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
        const luminance = .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2];
        data[i] = data[i + 1] = data[i + 2] = (luminance - 140) * 1.45 + 155;
    }
    context.putImageData(pixels, 0, 0);
    return canvas;
}

function cropBottom(image, height) {
    if (height === image.height) return image;
    const crop = document.createElement('canvas');
    crop.width = image.width;
    crop.height = height;
    crop.getContext('2d', { alpha: false }).drawImage(image, 0, 0);
    return crop;
}

function hasCardSeam(image) {
    const x = Math.round(image.width * .12);
    const width = image.width - 2 * x;
    const center = Math.round(image.height * .5);
    const radius = Math.round(image.height * .025);
    const pixels = image.getContext('2d').getImageData(x, center - radius, width, 2 * radius).data;
    for (let y = 0; y < 2 * radius; y++) {
        let light = 0;
        for (let x = 0; x < width; x += 4) {
            const i = (y * width + x) * 4;
            if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 222) light++;
        }
        if (light / Math.ceil(width / 4) > .96) return true;
    }
    return false;
}

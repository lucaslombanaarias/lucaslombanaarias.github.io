// Files and photos open in a popup on the page. If anything goes wrong, or someone holds Ctrl, the link works like a normal link
window.addEventListener('DOMContentLoaded', () => {
    if (!window.HTMLDialogElement) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const box = document.createElement('dialog');
    box.className = 'popup';
    box.innerHTML = `<div class="popup-bar"><h2 class="popup-title"></h2><a class="popup-download" download>Download</a><a class="popup-tab" target="_blank" rel="noopener" aria-label="Open in a new tab" title="Open in a new tab"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a><button class="popup-close" type="button" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div class="popup-body" tabindex="0"></div>`;
    document.body.append(box);
    const get = name => box.querySelector('.popup-' + name), body = get('body');
    let library, current = 0, doc = null, watch = null;
    // The PDF reader only loads when someone is about to open a PDF, so the pages stay fast
    const worker = new URL('js/pdf/pdf.worker.min.js', document.baseURI).href;
    const reader = () => {
        if (!library) {
            fetch(worker).catch(() => {});
            library = import('./pdf/pdf.min.js').then(lib => { lib.GlobalWorkerOptions.workerSrc = worker; return lib; }).catch(e => { library = null; throw e; });
        }
        return library;
    };
    const wait = text => { const p = document.createElement('p'); p.className = 'popup-note'; p.textContent = text; return p; };

    const drawPage = async (page, sheet, short) => {
        const width = sheet.clientWidth, base = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: width / base.width });
        // Short files get extra detail on a phone, so the text stays sharp when someone zooms in
        const sharp = Math.min(Math.max(devicePixelRatio || 1, 1.5) * (short && innerWidth < 768 ? 1.7 : 1), short ? 5 : 3, Math.sqrt(12e6 / (view.width * view.height)));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(view.width * sharp); canvas.height = Math.round(view.height * sharp);
        await page.render({ canvas, viewport: page.getViewport({ scale: width / base.width * sharp }) }).promise;
        sheet.replaceChildren(canvas);
        const addLink = (url, [x1, y1, x2, y2]) => {
            const [vx1, vy1] = base.convertToViewportPoint(x1, y1), [vx2, vy2] = base.convertToViewportPoint(x2, y2), link = document.createElement('a');
            Object.assign(link, { href: url, target: '_blank', rel: 'noopener', className: 'popup-link', title: url.replace(/^(https:\/\/|mailto:)/, '') });
            link.setAttribute('aria-label', link.title);
            Object.assign(link.style, { left: Math.min(vx1, vx2) / base.width * 100 + '%', top: Math.min(vy1, vy2) / base.height * 100 + '%', width: Math.abs(vx2 - vx1) / base.width * 100 + '%', height: Math.abs(vy2 - vy1) / base.height * 100 + '%' });
            sheet.append(link);
        };
        // Keep the links inside the PDF working
        const notes = (await page.getAnnotations()).filter(n => n.subtype === 'Link' && /^(https?|mailto):/.test(n.url || ''));
        notes.forEach(n => addLink(n.url, n.rect));
        if (notes.length) return;
        // My GitHub, LinkedIn, and email are plain text in the resume, so make those clickable too
        const text = await page.getTextContent(), pen = document.createElement('canvas').getContext('2d');
        for (const item of text.items) {
            for (const m of (item.str || '').matchAll(/(?:https?:\/\/)?(?:www\.)?(?:github\.com\/lucaslombanaarias[\w\/-]*|linkedin\.com\/in\/lucas-la)|lucaslombanaarias@gmail\.com/g)) {
                pen.font = '100px ' + (text.styles[item.fontName]?.fontFamily || 'serif');
                const all = pen.measureText(item.str).width, from = pen.measureText(item.str.slice(0, m.index)).width / all, to = pen.measureText(item.str.slice(0, m.index + m[0].length)).width / all;
                const [, , , size, x, y] = item.transform;
                addLink(m[0].includes('@') ? 'mailto:' + m[0] : 'https://' + m[0].replace(/^https?:\/\//, ''), [x + item.width * from, y - size * 0.25, x + item.width * to, y + size * 0.85]);
            }
        }
    };
    const showPdf = async (url, id) => {
        body.replaceChildren(wait('Loading'));
        const lib = await reader(), file = await lib.getDocument({ url, disableStream: true, disableAutoFetch: true, rangeChunkSize: 131072 }).promise;
        if (id !== current) { file.loadingTask.destroy(); return; }
        doc = file;
        const first = await file.getPage(1), size = first.getViewport({ scale: 1 });
        if (id !== current) return;
        body.replaceChildren();
        // Draw the pages close to the screen, one at a time starting with the one people are looking at, so long reports open as fast as short ones.
        // Clear the ones far away, so a long one doesn't use up a phone's memory
        const wanted = new Set(), short = file.numPages < 4;
        const distance = sheet => { const b = body.getBoundingClientRect(), r = sheet.getBoundingClientRect(); return r.bottom < b.top ? b.top - r.bottom + 1 : r.top > b.bottom ? r.top - b.bottom + 1 : (r.top - b.top) / 1e6; };
        let drawing = false;
        const drawNext = async () => {
            if (drawing) return;
            drawing = true;
            for (let sheet; id === current && (sheet = [...wanted].filter(s => !s.firstChild).sort((x, y) => distance(x) - distance(y))[0]);) {
                try {
                    const page = await file.getPage(+sheet.dataset.page), v = page.getViewport({ scale: 1 });
                    sheet.style.aspectRatio = v.width + ' / ' + v.height;
                    await drawPage(page, sheet, short);
                    // What the page says, for screen readers
                    const canvas = sheet.querySelector('canvas'), words = (await page.getTextContent()).items.map(i => i.str).join(' ');
                    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `Page ${sheet.dataset.page} of ${file.numPages}. ${words}`);
                } catch { if (id === current) sheet.replaceChildren(wait("This page didn't load.")); }
                if (!short && !wanted.has(sheet)) sheet.replaceChildren();
            }
            drawing = false;
        };
        watch = new IntersectionObserver(entries => {
            entries.forEach(e => { if (e.isIntersecting) wanted.add(e.target); else { wanted.delete(e.target); if (!short) e.target.replaceChildren(); } });
            drawNext();
        }, { root: body, rootMargin: '800px' });
        for (let n = 1; n <= file.numPages; n++) {
            const sheet = document.createElement('div');
            sheet.className = 'popup-page'; sheet.dataset.page = n; sheet.style.aspectRatio = size.width + ' / ' + size.height;
            body.append(sheet); watch.observe(sheet);
        }
    };
    const showPhoto = (link, id) => {
        const from = link.querySelector('img'), photo = new Image(), text = (link.closest('.carousel-item') || link.closest('.project-media'))?.querySelector('.caption')?.textContent;
        photo.alt = from ? from.alt : ''; photo.src = link.href; photo.className = 'popup-photo';
        body.replaceChildren(photo);
        if (text) { const p = document.createElement('p'); p.className = 'popup-caption'; p.textContent = text; body.append(p); }
    };

    const open = (link, pdf) => {
        const id = ++current;
        box.classList.toggle('is-photo', !pdf);
        get('title').textContent = link.dataset.title || '';
        get('download').href = get('tab').href = link.href;
        get('download').setAttribute('download', link.href.split('/').pop());
        document.documentElement.style.overflow = 'hidden';
        box.showModal();
        document.dispatchEvent(new Event('popup'));
        body.scrollTop = 0;
        history.pushState({ popup: true }, '');
        if (!pdf) return showPhoto(link, id);
        showPdf(link.href, id).catch(() => { if (id === current) { const a = document.createElement('a'); Object.assign(a, { href: link.href, target: '_blank', rel: 'noopener', textContent: 'Open it in a new tab' }); const p = wait("This didn't load here. "); p.append(a); body.replaceChildren(p); } });
    };
    // Close with the X, Esc, a click outside, or the back button on a phone
    const close = () => { if (history.state && history.state.popup) history.back(); else box.close(); };
    window.addEventListener('popstate', () => { if (box.open) box.close(); });
    box.addEventListener('cancel', e => { e.preventDefault(); close(); });
    box.addEventListener('click', e => { if (e.target === box || (box.classList.contains('is-photo') && e.target === body)) close(); });
    box.addEventListener('close', () => { current++; document.documentElement.style.overflow = ''; if (watch) watch.disconnect(); if (doc) doc.loadingTask.destroy(); watch = doc = null; body.replaceChildren(); document.dispatchEvent(new Event('popup')); });
    get('close').addEventListener('click', close);

    document.querySelectorAll('a[href$=".pdf"], a[href^="assets/img/"]').forEach(link => {
        const pdf = link.href.endsWith('.pdf');
        if (pdf) ['pointerenter', 'touchstart', 'focus'].forEach(name => link.addEventListener(name, () => reader().catch(() => {}), { once: true, passive: true }));
        link.addEventListener('click', e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
            e.preventDefault(); open(link, pdf);
        });
    });
});

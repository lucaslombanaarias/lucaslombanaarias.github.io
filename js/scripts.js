/*!
* Start Bootstrap - Resume v7.0.6 (https://startbootstrap.com/theme/resume)
* Copyright 2013-2023 Start Bootstrap
* Licensed under MIT (https://github.com/StartBootstrap/startbootstrap-resume/blob/master/LICENSE)
*/
//
// Scripts
// 

window.addEventListener('DOMContentLoaded', event => {

    // Collapse responsive navbar when toggler is visible
    const navbarToggler = document.body.querySelector('.navbar-toggler');
    const responsiveNavItems = [].slice.call(
        document.querySelectorAll('#navbarResponsive .nav-link')
    );
    responsiveNavItems.map(function (responsiveNavItem) {
        responsiveNavItem.addEventListener('click', () => {
            if (window.getComputedStyle(navbarToggler).display !== 'none') {
                navbarToggler.click();
            }
        });
    });

});

window.addEventListener('DOMContentLoaded', () => {

    // Some people turn off motion in their device settings. Clips stay still for them, with controls to play one
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Keep the slider arrows centered on the picture, not on the caption under it
    document.querySelectorAll('.photos').forEach(slider => {
        bootstrap.Carousel.getOrCreateInstance(slider); // makes swiping work on phones right away
        const place = () => {
            const frame = slider.querySelector('.carousel-item.active .slide-frame');
            slider.querySelectorAll('.carousel-control-prev, .carousel-control-next').forEach(arrow => { arrow.style.height = frame.offsetHeight + 'px'; });
        };
        new ResizeObserver(place).observe(slider);
        // Start the clip on the slide that just came in
        slider.addEventListener('slid.bs.carousel', e => { const clip = e.relatedTarget.querySelector('video'); if (clip && !still) clip.play().catch(() => {}); });
    });

    // Each clip's still picture loads only when someone scrolls near it, so the page opens faster
    document.querySelectorAll('video[data-still]').forEach(clip => {
        const near = new IntersectionObserver(entries => {
            if (!entries.some(e => e.isIntersecting)) return;
            near.disconnect();
            clip.poster = clip.dataset.still;
        }, { rootMargin: '1000px' });
        near.observe(clip.closest('.photos') || clip);
    });

    // Start each looping clip when it's near the screen and stop it when it's not. They load one at a time, the ones on the screen
    // first and then the ones just past it, so slow internet isn't split between them. If the browser won't start one, show the controls so it doesn't look like a photo
    const clips = [...document.querySelectorAll('video[data-autoplay]')], near = new Set(), onScreen = new Set(), begun = new Map(), ready = new Set();
    const loaded = clip => clip.buffered.length > 0 && clip.buffered.end(clip.buffered.length - 1) > clip.duration - 0.5;
    const startClips = () => {
        if (document.querySelector('.popup[open]')) return;
        const next = clips.filter(clip => near.has(clip));
        for (const clip of [...next.filter(clip => onScreen.has(clip)), ...next.filter(clip => !onScreen.has(clip))]) {
            if (clip.paused && !clip.dataset.wait) clip.play().catch(e => { if (e.name === 'NotAllowedError' && !clip.closest('a')) clip.controls = true; });
            if (!begun.has(clip)) { begun.set(clip, Date.now()); setTimeout(startClips, 45000); }
            // The next one can go once this one has loaded, or right away if the internet is fast, or after 45 seconds
            const time = Date.now() - begun.get(clip), fast = time < 5000 && clip.readyState === 4 && clip.networkState === 1;
            if (loaded(clip) || clip.error || fast || time > 44000) ready.add(clip);
            if (!ready.has(clip)) return;
        }
    };
    const unload = clip => { begun.delete(clip); ready.delete(clip); delete clip.dataset.wait; clip.load(); };
    // While a popup is open, the clips behind it wait, so the file gets all of the internet
    if (!still) document.addEventListener('popup', () => {
        if (!document.querySelector('.popup[open]')) return startClips();
        clips.forEach(clip => { clip.pause(); if (begun.has(clip) && !loaded(clip)) unload(clip); });
    });
    clips.forEach(clip => {
        if (still) { clip.controls = !clip.closest('a'); return; }
        new IntersectionObserver(entries => {
            if (entries[0].isIntersecting) near.add(clip); else { near.delete(clip); clip.pause(); }
            startClips();
        }, { rootMargin: '300px' }).observe(clip);
        // A clip counts as on the screen when at least half of it shows. If one leaves before it's done loading, it stops loading,
        // so the clip that's on the screen now gets all of the internet
        new IntersectionObserver(entries => {
            const e = entries[entries.length - 1];
            if (e.intersectionRatio >= 0.5) onScreen.add(clip); else onScreen.delete(clip);
            if (!e.isIntersecting && begun.has(clip) && !loaded(clip)) unload(clip);
            startClips();
        }, { threshold: [0, 0.5] }).observe(clip);
        ['progress', 'suspend', 'error'].forEach(name => clip.addEventListener(name, startClips));
        // If one runs out of video, wait for enough to load instead of freezing over and over
        clip.addEventListener('waiting', () => {
            if (!clip.currentTime || loaded(clip) || clip.dataset.wait) return;
            clip.dataset.wait = 1;
            clip.pause();
            clip.addEventListener('canplaythrough', () => { delete clip.dataset.wait; startClips(); }, { once: true });
        });
    });

    // Clips start with no sound, because browsers block it. This adds a button that turns it on and starts the clip over
    const icon = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M3 9v6h4l5 5V4L7 9z"/><path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" d="' + d + '"/></svg>';
    const quiet = new Map();
    if (!still) document.querySelectorAll('video[data-sound]').forEach(clip => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sound';
        const set = on => {
            clip.muted = !on;
            button.setAttribute('aria-pressed', on);
            button.setAttribute('aria-label', 'Sound');
            button.innerHTML = icon(on ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5');
        };
        quiet.set(clip, () => set(false));
        button.addEventListener('click', () => {
            const on = clip.muted;
            quiet.forEach(off => off()); // only one clip has sound at a time
            if (!on) return;
            set(true);
            clip.currentTime = 0;
            clip.play().catch(() => {});
        });
        set(false);
        clip.after(button);
        // Turn the sound back off when the clip leaves the screen
        new IntersectionObserver(entries => { if (!entries[0].isIntersecting && !clip.muted) set(false); }).observe(clip);
    });

    // Load the 3D viewer only when someone scrolls near it
    const viewer = document.getElementById('lock-box-3d');
    if (viewer) {
        const watcher = new IntersectionObserver(entries => {
            if (!entries.some(e => e.isIntersecting)) return;
            watcher.disconnect();
            const script = document.createElement('script');
            script.src = 'js/lock-box-viewer.js';
            document.body.appendChild(script);
        }, { rootMargin: '600px' });
        watcher.observe(viewer);
    }

});

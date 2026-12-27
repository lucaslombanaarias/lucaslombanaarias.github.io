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

    // Start each looping clip when it's on screen. If the browser won't, show the controls so it doesn't look like a photo
    document.querySelectorAll('video[data-autoplay]').forEach(clip => {
        if (still) { clip.controls = !clip.closest('a'); return; }
        new IntersectionObserver(entries => {
            if (!entries[0].isIntersecting || !clip.paused) return;
            clip.play().catch(e => { if (e.name === 'NotAllowedError' && !clip.closest('a')) clip.controls = true; });
        }, { rootMargin: '300px' }).observe(clip);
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


(function () {
    'use strict';

    var $ = function (s, c) {
        return (c || document).querySelector(s);
    };

    var $$ = function (s, c) {
        return Array.prototype.slice.call(
            (c || document).querySelectorAll(s)
        );
    };

    var reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    var root = document.documentElement;

    // Theme
    try {
        var savedTheme = localStorage.getItem('theme');

        if (savedTheme === 'light' || savedTheme === 'dark') {
            root.setAttribute('data-theme', savedTheme);
        } else if (
            window.matchMedia('(prefers-color-scheme: dark)').matches
        ) {
            root.setAttribute('data-theme', 'dark');
        }
    } catch (e) {}

    var themeToggle = $('#themeToggle');

    if (themeToggle) {
        themeToggle.addEventListener('click', function () {
            var next =
                root.getAttribute('data-theme') === 'dark'
                    ? 'light'
                    : 'dark';

            root.setAttribute('data-theme', next);

            try {
                localStorage.setItem('theme', next);
            } catch (e) {}
        });
    }

    // Homepage preloader
    var preloader = $('#preloader');
    var started = Date.now();

    function hidePreloader() {
        setTimeout(function () {
            if (preloader) {
                preloader.classList.add('done');
            }

            document.body.classList.remove('is-loading');

            initReveal();
            typeWords();
        }, Math.max(0, 1400 - (Date.now() - started)));
    }

    if (preloader) {
        document.body.classList.add('is-loading');

        if (document.readyState === 'complete') {
            hidePreloader();
        } else {
            window.addEventListener('load', hidePreloader, {
                once: true
            });
        }
    } else {
        initReveal();
        typeWords();
    }

    // Typed text
    function typeWords() {
        var el = $('#typed');

        if (!el || reduceMotion) return;

        var words;

        try {
            words = JSON.parse(el.getAttribute('data-words'));
        } catch (e) {
            return;
        }

        if (!Array.isArray(words) || !words.length) return;

        var w = 0;
        var i = words[0].length;
        var deleting = true;

        (function tick() {
            var word = words[w];

            el.textContent = word.slice(0, i);

            var delay = deleting ? 35 : 75;

            if (!deleting && i === word.length) {
                deleting = true;
                delay = 1600;
            } else if (deleting && i === 0) {
                deleting = false;
                w = (w + 1) % words.length;
                delay = 300;
            } else {
                i += deleting ? -1 : 1;
            }

            setTimeout(tick, delay);
        })();
    }

    // Counters and scroll reveal
    function animateCount(el) {
        var target =
            parseFloat(el.getAttribute('data-count')) || 0;

        var suffix =
            el.getAttribute('data-suffix') || '';

        if (reduceMotion) {
            el.textContent = target + suffix;
            return;
        }

        var t0 = null;

        requestAnimationFrame(function step(ts) {
            if (!t0) t0 = ts;

            var p = Math.min((ts - t0) / 1600, 1);

            el.textContent =
                Math.round(
                    target * (1 - Math.pow(1 - p, 3))
                ) + suffix;

            if (p < 1) {
                requestAnimationFrame(step);
            }
        });
    }

    function initReveal() {
        if (!('IntersectionObserver' in window)) {
            $$('.reveal').forEach(function (el) {
                el.classList.add('in');

                $$('[data-count]', el).forEach(animateCount);
            });

            return;
        }

        var io = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (e) {
                    if (!e.isIntersecting) return;

                    e.target.classList.add('in');

                    $$('[data-count]', e.target).forEach(
                        animateCount
                    );

                    io.unobserve(e.target);
                });
            },
            {
                threshold: 0.12,
                rootMargin: '0px 0px -30px 0px'
            }
        );

        $$('.reveal').forEach(function (el) {
            io.observe(el);
        });
    }

    // Navbar and scroll progress
    var navbar = $('#navbar');
    var progress = $('#scrollProgress');
    var toTop = $('#toTop');

    var ticking = false;

    function onScroll() {
        var y = window.scrollY;

        var max =
            document.documentElement.scrollHeight -
            window.innerHeight;

        if (navbar) {
            navbar.classList.toggle('scrolled', y > 10);
        }

        if (toTop) {
            toTop.classList.toggle('show', y > 600);
        }

        if (progress) {
            progress.style.transform =
                'scaleX(' + (max > 0 ? y / max : 0) + ')';
        }

        ticking = false;
    }

    window.addEventListener(
        'scroll',
        function () {
            if (!ticking) {
                requestAnimationFrame(onScroll);
                ticking = true;
            }
        },
        { passive: true }
    );

    onScroll();

    if (toTop) {
        toTop.addEventListener('click', function () {
            window.scrollTo({
                top: 0,
                behavior: reduceMotion ? 'auto' : 'smooth'
            });
        });
    }

    // Mobile navigation
    var menu = $('#navMenu');
    var backdrop = $('#navBackdrop');

    function closeMenu() {
        if (
            menu &&
            menu.classList.contains('show') &&
            window.bootstrap
        ) {
            window.bootstrap.Collapse
                .getOrCreateInstance(menu)
                .hide();
        }
    }

    if (menu && navbar) {
        menu.addEventListener('show.bs.collapse', function () {
            document.body.classList.add('menu-open');
            navbar.classList.add('open');
        });

        menu.addEventListener('hide.bs.collapse', function () {
            document.body.classList.remove('menu-open');
            navbar.classList.remove('open');
        });
    }

    if (backdrop) {
        backdrop.addEventListener('click', closeMenu);
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeMenu();
    });

    window.addEventListener('resize', function () {
        if (window.innerWidth >= 992) closeMenu();
    });

    $$('.navbar .nav-link, #navMenu .btn').forEach(function (a) {
        a.addEventListener('click', closeMenu);
    });

    // Scroll spy
    var links = $$('.navbar .nav-link');

    if ('IntersectionObserver' in window) {
        var spy = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (e) {
                    if (!e.isIntersecting) return;

                    links.forEach(function (a) {
                        a.classList.toggle(
                            'active',
                            a.getAttribute('href') ===
                                '#' + e.target.id
                        );
                    });
                });
            },
            {
                rootMargin: '-45% 0px -50% 0px'
            }
        );

        $$('main section[id]').forEach(function (s) {
            spy.observe(s);
        });
    }

    // Ripple effect
    document.addEventListener('click', function (e) {
        var b = e.target.closest('.ripple');

        if (!b || b.disabled) return;

        var r = b.getBoundingClientRect();
        var s = Math.max(r.width, r.height);

        var d = document.createElement('span');

        d.className = 'ripple-dot';

        d.style.cssText =
            'width:' + s + 'px;' +
            'height:' + s + 'px;' +
            'left:' + (e.clientX - r.left - s / 2) + 'px;' +
            'top:' + (e.clientY - r.top - s / 2) + 'px';

        b.appendChild(d);

        setTimeout(function () {
            d.remove();
        }, 700);
    });

    // 3D tilt and magnetic effects
    if (
        window.matchMedia('(hover: hover)').matches &&
        !reduceMotion
    ) {
        $$('.tilt').forEach(function (card) {
            card.addEventListener('mousemove', function (e) {
                var r = card.getBoundingClientRect();

                var x = (e.clientX - r.left) / r.width;
                var y = (e.clientY - r.top) / r.height;

                card.style.transform =
                    'rotateX(' + ((0.5 - y) * 10) + 'deg) ' +
                    'rotateY(' + ((x - 0.5) * 12) + 'deg) ' +
                    'translateY(-4px)';

                card.style.setProperty('--mx', (x * 100) + '%');
                card.style.setProperty('--my', (y * 100) + '%');
            });

            card.addEventListener('mouseleave', function () {
                card.style.transform = '';
            });
        });

        $$('.magnetic').forEach(function (b) {
            b.addEventListener('mousemove', function (e) {
                var r = b.getBoundingClientRect();

                b.style.transform =
                    'translate(' +
                    ((e.clientX - r.left - r.width / 2) * 0.2) +
                    'px,' +
                    ((e.clientY - r.top - r.height / 2) * 0.3) +
                    'px)';
            });

            b.addEventListener('mouseleave', function () {
                b.style.transform = '';
            });
        });
    }

    // Detector elements
    var MAX_MB = 5;

    var form = $('#uploadForm');
    var input = $('#leafInput');
    var zone = $('#dropzone');
    var preview = $('#preview');

    var img = $('#previewImg');
    var meta = $('#fileMeta');
    var err = $('#fileError');

    var btn = $('#submitBtn');
    var label = $('#btnLabel');

    var removeBtn = $('#removeBtn');
    var changeBtn = $('#changeBtn');

    var objectUrl = null;
    var isSubmitting = false;

    if (form && input && zone && preview && img && btn) {
        var stepEls = $$('.u-step', form);
        var lineEls = $$('.u-line', form);

        function setStep(n) {
            stepEls.forEach(function (el, i) {
                el.classList.toggle('active', i + 1 === n);
                el.classList.toggle('done', i + 1 < n);
            });

            lineEls.forEach(function (el, i) {
                el.classList.toggle('fill', i + 1 < n);
            });
        }

        function showEmpty() {
            preview.classList.add('is-hidden');
            zone.classList.remove('is-hidden');

            btn.disabled = true;

            setStep(1);
        }

        function showImage() {
            zone.classList.add('is-hidden');
            preview.classList.remove('is-hidden');

            btn.disabled = false;

            setStep(2);
        }

        function clearFile() {
            input.value = '';

            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
                objectUrl = null;
            }

            img.removeAttribute('src');

            if (meta) meta.textContent = '';

            showEmpty();
        }

        function showError(msg) {
            clearFile();

            if (err) {
                err.textContent = msg;
                err.hidden = false;
            }
        }

        function handleFile() {
            if (err) err.hidden = true;

            var f = input.files && input.files[0];

            if (!f) {
                clearFile();
                return;
            }

            if (!/^image\/(jpeg|png)$/.test(f.type)) {
                showError('Please choose a JPG or PNG image.');
                return;
            }

            if (f.size > MAX_MB * 1024 * 1024) {
                showError(
                    'That image is larger than ' +
                    MAX_MB +
                    ' MB. Please pick a smaller one.'
                );
                return;
            }

            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }

            objectUrl = URL.createObjectURL(f);
            img.src = objectUrl;

            if (meta) {
                meta.textContent =
                    f.name +
                    ' · ' +
                    (f.size / 1024 / 1024).toFixed(2) +
                    ' MB';
            }

            showImage();
        }

        input.addEventListener('change', handleFile);

        if (removeBtn) {
            removeBtn.addEventListener('click', clearFile);
        }

        if (changeBtn) {
            changeBtn.addEventListener('click', function () {
                input.click();
            });
        }

        // Drag and drop
        ['dragenter', 'dragover'].forEach(function (n) {
            form.addEventListener(n, function (e) {
                e.preventDefault();

                form.classList.add('is-dragover');
                zone.classList.add('is-dragover');
            });
        });

        ['dragleave', 'drop'].forEach(function (n) {
            form.addEventListener(n, function (e) {
                if (
                    n === 'dragleave' &&
                    form.contains(e.relatedTarget)
                ) {
                    return;
                }

                form.classList.remove('is-dragover');
                zone.classList.remove('is-dragover');
            });
        });

        form.addEventListener('drop', function (e) {
            e.preventDefault();

            var files =
                e.dataTransfer && e.dataTransfer.files;

            if (files && files.length) {
                try {
                    input.files = files;
                    handleFile();
                } catch (x) {
                    showError(
                        'Drag & drop is not supported here. ' +
                        'Please click to browse.'
                    );
                }
            }
        });

        // Detector analysis loader
        var loader = $('#analysisLoader');
        var loaderImg = $('#loaderImg');
        var loaderStep = $('#loaderStep');
        var loaderBar = $('#loaderBar');

        var steps = [
            ['Uploading image', 15],
            ['Preprocessing leaf', 38],
            ['Running AI model', 65],
            ['Checking for blight', 85],
            ['Preparing your report', 94]
        ];

        var stepTimer = null;

        function showLoader() {
            if (!loader) return;

            clearTimeout(stepTimer);

            if (loaderImg && img.src) {
                loaderImg.src = img.src;
            }

            loader.hidden = false;
            document.body.style.overflow = 'hidden';

            var i = 0;

            function next() {
                if (i >= steps.length) return;

                if (loaderStep) {
                    loaderStep.textContent = steps[i][0] + '…';
                }

                if (loaderBar) {
                    loaderBar.style.width = steps[i][1] + '%';
                }

                i++;

                stepTimer = setTimeout(next, 1100);
            }

            next();
        }

        function hideLoader() {
            clearTimeout(stepTimer);

            if (loader) loader.hidden = true;
            if (loaderBar) loaderBar.style.width = '0';

            document.body.style.overflow = '';

            isSubmitting = false;

            if (label) {
                label.textContent = 'Detect disease';
            }

            if (input.files && input.files.length) {
                showImage();
            } else {
                showEmpty();
            }
        }

        // Submit normally to Flask after showing the loader
        form.addEventListener('submit', function (e) {
            if (isSubmitting) {
                e.preventDefault();
                return;
            }

            if (!input.files || !input.files.length) {
                e.preventDefault();
                showError('Please choose a leaf photo first.');
                return;
            }

            var file = input.files[0];

            if (
                !/^image\/(jpeg|png)$/.test(file.type) ||
                file.size > MAX_MB * 1024 * 1024
            ) {
                e.preventDefault();
                handleFile();
                return;
            }

            isSubmitting = true;
            btn.disabled = true;

            if (label) {
                label.textContent = 'Analyzing…';
            }

            setStep(3);
            showLoader();
        });

        window.addEventListener('pageshow', function (e) {
            if (e.persisted) {
                hideLoader();
            }
        });
    }

    // Contact form
    var toast = $('#toast');
    var toastTimer = null;

    function showToast(msg) {
        if (!toast) return;

        toast.textContent = msg;
        toast.classList.add('show');

        clearTimeout(toastTimer);

        toastTimer = setTimeout(function () {
            toast.classList.remove('show');
        }, 3200);
    }

    var cform = $('#contactForm');

    if (cform) {
        cform.addEventListener('submit', function (e) {
            e.preventDefault();

            var ok = true;

            $$('input, textarea', cform).forEach(function (f) {
                var valid =
                    f.value.trim() !== '' &&
                    (
                        f.type !== 'email' ||
                        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value)
                    );

                f.parentElement.classList.toggle('invalid', !valid);

                if (!valid) ok = false;
            });

            if (!ok) {
                showToast('Please fill in all fields correctly.');
                return;
            }

            cform.reset();

            showToast('Thanks! Your message has been noted.');
        });

        $$('input, textarea', cform).forEach(function (f) {
            f.addEventListener('input', function () {
                f.parentElement.classList.remove('invalid');
            });
        });
    }

    // Footer year
    var year = $('#year');

    if (year) {
        year.textContent = new Date().getFullYear();
    }

})();


(function () {
    'use strict';

    var section = document.getElementById('leaves');

    if (!section) return;

    var texts = Array.prototype.slice.call(
        section.querySelectorAll('.sl-text')
    );

    var pills = Array.prototype.slice.call(
        section.querySelectorAll('.sl-pill')
    );

    var now = document.getElementById('slNow');
    var bar = document.getElementById('slBar');

    var reduce = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    function show(i) {
        texts.forEach(function (t, n) {
            t.classList.toggle('active', n === i);
        });

        pills.forEach(function (p, n) {
            p.classList.toggle('active', n === i);

            p.setAttribute(
                'aria-selected',
                n === i ? 'true' : 'false'
            );
        });

        section.setAttribute('data-slide', i);

        if (now) {
            now.textContent = ('0' + (i + 1)).slice(-2);
        }
    }

    if (!window.Swiper) {
        show(0);
        return;
    }

    var swiper = new Swiper('.leafSwiper', {
        effect: 'creative',

        creativeEffect: {
            limitProgress: 2,

            prev: {
                translate: ['-45%', 0, -300],
                rotate: [0, 0, -14],
                opacity: 0
            },

            next: {
                translate: ['75%', 0, -300],
                rotate: [0, 0, 14],
                opacity: 0
            }
        },

        speed: 900,
        grabCursor: true,
        rewind: true,

        keyboard: {
            enabled: true,
            onlyInViewport: true
        },

        pagination: {
            el: '.leaf-pagination',
            clickable: true
        },

        autoplay: reduce
            ? false
            : {
                delay: 5000,
                disableOnInteraction: false,
                pauseOnMouseEnter: true
            }
    });

    swiper.on('slideChange', function () {
        show(swiper.realIndex);
    });

    swiper.on('autoplayTimeLeft', function (s, time, progress) {
        if (bar) {
            bar.style.transform =
                'scaleX(' + (1 - progress) + ')';
        }
    });

    var prev = document.getElementById('slPrev');
    var next = document.getElementById('slNext');

    if (prev) {
        prev.addEventListener('click', function () {
            swiper.slidePrev();
        });
    }

    if (next) {
        next.addEventListener('click', function () {
            swiper.slideNext();
        });
    }

    pills.forEach(function (p) {
        p.addEventListener('click', function () {
            var index = parseInt(
                p.getAttribute('data-go'),
                10
            );

            if (!Number.isNaN(index)) {
                swiper.slideTo(index);
            }
        });
    });

    show(0);

    if (
        swiper.autoplay &&
        'IntersectionObserver' in window
    ) {
        new IntersectionObserver(
            function (entries) {
                if (entries[0].isIntersecting) {
                    swiper.autoplay.start();
                } else {
                    swiper.autoplay.stop();
                }
            },
            {
                threshold: 0.35
            }
        ).observe(section);
    }

})();


// Disease filters
(function () {
    'use strict';

    var chips = Array.prototype.slice.call(document.querySelectorAll('.dz-chip'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('.dz-card'));

    if (!chips.length) return;

    chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
            var type = chip.getAttribute('data-type');

            chips.forEach(function (c) {
                c.classList.toggle('active', c === chip);
            });

            var n = 0;

            cards.forEach(function (card) {
                var show = type === 'all' || card.getAttribute('data-type') === type;

                card.classList.toggle('hide', !show);

                if (show) {
                    card.style.setProperty('--i', n++ % 9);
                    card.style.animation = 'none';
                    void card.offsetWidth;
                    card.style.animation = '';
                }
            });
        });
    });
})();

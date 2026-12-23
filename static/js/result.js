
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
        var saved = localStorage.getItem('theme');

        if (saved === 'light' || saved === 'dark') {
            root.setAttribute('data-theme', saved);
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

    // Result page preloader
    var pre = $('#preloader');
    var started = Date.now();

    function hidePre() {
        setTimeout(function () {
            if (pre) {
                pre.classList.add('done');
            }

            document.body.classList.remove('is-loading');

            initReveal();
        }, Math.max(0, 1000 - (Date.now() - started)));
    }

    if (pre) {
        document.body.classList.add('is-loading');

        if (document.readyState === 'complete') {
            hidePre();
        } else {
            window.addEventListener('load', hidePre, {
                once: true
            });
        }
    } else {
        initReveal();
    }

    // Count-up numbers
    function countUp(el) {
        var target =
            parseFloat(el.getAttribute('data-count')) || 0;

        if (reduceMotion) {
            el.textContent = target.toFixed(1) + '%';
            return;
        }

        var t0 = null;

        requestAnimationFrame(function step(ts) {
            if (!t0) t0 = ts;

            var p = Math.min((ts - t0) / 1800, 1);

            var value =
                target * (1 - Math.pow(1 - p, 3));

            el.textContent = value.toFixed(1) + '%';

            if (p < 1) {
                requestAnimationFrame(step);
            }
        });
    }

    // Scroll reveal
    function initReveal() {
        var elements = $$('.reveal');

        if (!('IntersectionObserver' in window)) {
            elements.forEach(function (el) {
                el.classList.add('in');

                $$('[data-count]', el).forEach(countUp);
            });

            return;
        }

        var io = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (e) {
                    if (!e.isIntersecting) return;

                    var el = e.target;

                    el.classList.add('in');

                    $$('[data-count]', el).forEach(function (n) {
                        setTimeout(function () {
                            countUp(n);
                        }, 500);
                    });

                    io.unobserve(el);
                });
            },
            {
                threshold: 0.12
            }
        );

        elements.forEach(function (el) {
            io.observe(el);
        });
    }

    // Navbar and scroll progress
    var nav = $('#navbar');
    var bar = $('#scrollProgress');
    var ticking = false;

    function onScroll() {
        var max =
            document.documentElement.scrollHeight -
            window.innerHeight;

        if (nav) {
            nav.classList.toggle(
                'scrolled',
                window.scrollY > 10
            );
        }

        if (bar) {
            bar.style.transform =
                'scaleX(' +
                (max > 0 ? window.scrollY / max : 0) +
                ')';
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

    // Tabs
    var tabs = $$('.r-tab');
    var ind = $('.tab-ind');
    var tabsWrap = $('.r-tabs');

    function moveIndicator(t) {
        if (!ind || !t) return;

        ind.style.setProperty('--l', t.offsetLeft + 'px');
        ind.style.setProperty('--w', t.offsetWidth + 'px');
    }

    function selectTab(t, focus) {
        if (!t) return;

        tabs.forEach(function (x) {
            var on = x === t;

            x.classList.toggle('active', on);

            x.setAttribute(
                'aria-selected',
                on ? 'true' : 'false'
            );

            x.tabIndex = on ? 0 : -1;

            var pane = document.getElementById(
                x.getAttribute('aria-controls')
            );

            if (pane) {
                pane.hidden = !on;
            }
        });

        moveIndicator(t);

        if (focus) {
            t.focus();
        }

        if (
            t.scrollIntoView &&
            tabsWrap &&
            tabsWrap.scrollWidth > tabsWrap.clientWidth
        ) {
            t.scrollIntoView({
                inline: 'center',
                block: 'nearest',
                behavior: reduceMotion ? 'auto' : 'smooth'
            });
        }
    }

    if (tabs.length) {
        tabs.forEach(function (t, i) {
            t.addEventListener('click', function () {
                selectTab(t);
            });

            t.addEventListener('keydown', function (e) {
                var next = null;

                if (e.key === 'ArrowRight') {
                    next = tabs[(i + 1) % tabs.length];
                } else if (e.key === 'ArrowLeft') {
                    next = tabs[
                        (i - 1 + tabs.length) % tabs.length
                    ];
                } else if (e.key === 'Home') {
                    next = tabs[0];
                } else if (e.key === 'End') {
                    next = tabs[tabs.length - 1];
                }

                if (next) {
                    e.preventDefault();
                    selectTab(next, true);
                }
            });
        });

        var initialTab =
            $('.r-tab.active') || tabs[0];

        selectTab(initialTab);

        window.addEventListener('resize', function () {
            moveIndicator($('.r-tab.active'));
        });

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(function () {
                moveIndicator($('.r-tab.active'));
            });
        }
    }

    // Care stepper (healthy result): one tip at a time
    var stepper = $('#careStepper');

    if (stepper) {
        var steps = $$('.care-step', stepper);
        var dots = $$('.care-dot', stepper);
        var careBar = $('#careBar');
        var carePrev = $('#carePrev');
        var careNext = $('#careNext');
        var cur = 0;

        var showStep = function (i) {
            cur = (i + steps.length) % steps.length;

            steps.forEach(function (s, n) {
                s.classList.toggle('active', n === cur);
            });

            dots.forEach(function (d, n) {
                d.classList.toggle('active', n === cur);
                d.setAttribute('aria-current', n === cur ? 'true' : 'false');
            });

            if (careBar) {
                careBar.style.transform =
                    'scaleX(' + (cur + 1) / steps.length + ')';
            }

            if (careNext) {
                var last = cur === steps.length - 1;

                careNext.textContent = last ? '\u21BA' : '\u2192';
                careNext.setAttribute(
                    'aria-label',
                    last ? 'Start again from the first tip' : 'Next tip'
                );
            }
        };

        if (steps.length) {
            if (carePrev) {
                carePrev.addEventListener('click', function () {
                    showStep(cur - 1);
                });
            }

            if (careNext) {
                careNext.addEventListener('click', function () {
                    showStep(cur + 1);
                });
            }

            dots.forEach(function (d) {
                d.addEventListener('click', function () {
                    showStep(parseInt(d.getAttribute('data-go'), 10) || 0);
                });
            });

            stepper.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    showStep(cur + 1);
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    showStep(cur - 1);
                }
            });

            var touchX = null;

            stepper.addEventListener('touchstart', function (e) {
                touchX = e.changedTouches[0].clientX;
            }, { passive: true });

            stepper.addEventListener('touchend', function (e) {
                if (touchX === null) return;

                var dx = e.changedTouches[0].clientX - touchX;

                touchX = null;

                if (Math.abs(dx) > 45) {
                    showStep(cur + (dx < 0 ? 1 : -1));
                }
            }, { passive: true });

            showStep(0);
        }
    }

    // Info cards: gentle 3D tilt and a light that follows the pointer
    (function () {
        if (reduceMotion || !window.matchMedia('(hover: hover)').matches) return;

        $$('.info-card').forEach(function (card) {
            card.addEventListener('pointermove', function (e) {
                var r = card.getBoundingClientRect();
                var x = (e.clientX - r.left) / r.width;
                var y = (e.clientY - r.top) / r.height;

                card.style.setProperty('--ry', ((x - 0.5) * 7).toFixed(2) + 'deg');
                card.style.setProperty('--rx', ((0.5 - y) * 7).toFixed(2) + 'deg');
                card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
                card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
            });

            card.addEventListener('pointerleave', function () {
                card.style.setProperty('--rx', '0deg');
                card.style.setProperty('--ry', '0deg');
            });
        });
    })();

    // Print report: show the date in the reader's own time zone and name the PDF
    (function () {
        var t = $('#prDate');
        var oldTitle = document.title;

        if (t) {
            var d = new Date(t.getAttribute('datetime'));

            if (!isNaN(d)) {
                t.textContent = d.toLocaleString(undefined, {
                    day: '2-digit', month: 'long', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                });
            }
        }

        window.addEventListener('beforeprint', function () {
            var id = $('.pr-id dd');

            document.title = 'Dr-Leaf-Report-' + (id ? id.textContent.trim() : 'leaf');
        });

        window.addEventListener('afterprint', function () {
            document.title = oldTitle;
        });
    })();

    // Ripple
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

    // Print report
    var printBtn = $('#printBtn');

    if (printBtn) {
        printBtn.addEventListener('click', function () {
            window.print();
        });
    }

    // Footer year
    var year = $('#year');

    if (year) {
        year.textContent = new Date().getFullYear();
    }

})();

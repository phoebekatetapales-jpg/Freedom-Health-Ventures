/* ==========================================================================
   Partnership funnel (partnership.html)
   --------------------------------------------------------------------------
   1. Autoplay the overview video while it is on screen
   2. Reveal the "Apply for Partnership" CTA when 5 seconds remain
   3. Survey popup
   ========================================================================== */
(function () {
  const video = document.getElementById('mainVideo');
  const section = document.getElementById('videoSection');
  const cta = document.getElementById('ctaContainer');
  const modal = document.getElementById('surveyModal');
  const openBtn = document.getElementById('openSurvey');
  const closeBtn = document.getElementById('closeModal');
  const CTA_SECONDS_LEFT = 5;

  /* 1. Autoplay the overview video while it is on screen */
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
  }, { threshold: 0.5 }).observe(section);

  /* 2. Reveal the CTA when 5 seconds remain (or the video can't load) */
  const showCta = () => cta.classList.add('show');
  video.addEventListener('timeupdate', () => {
    if (video.duration && video.duration - video.currentTime <= CTA_SECONDS_LEFT) showCta();
  });
  video.addEventListener('ended', showCta);
  video.addEventListener('error', showCta, true);

  /* 3. Survey popup (iframe loads on first open) */
  const iframe = modal.querySelector('iframe');
  const openModal = () => {
    if (!iframe.src) iframe.src = iframe.dataset.src;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  };
  const closeModal = () => {
    modal.hidden = true;
    document.body.style.overflow = '';
    openBtn.focus();
  };
  openBtn.addEventListener('click', openModal);
  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
})();

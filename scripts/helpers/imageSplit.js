function handleImageBlock(block, currentPage, pageHeight) {
  // 1) find the actual <img>
  const img = block.tagName === 'IMG' ? block : block.querySelector('img');
  if (!img) return handleMoveBlockToNextPage(block, currentPage, pageHeight);

  // 2) normalize layout
  img.style.maxWidth = '100%';
  img.style.height = img.style.height || 'auto';
  img.style.display = 'block';

  // 3) ensure we know the rendered height BEFORE we decide where to put it
  // try to get intrinsic size; if not ready, conservatively assume it may be tall
  const pageContentWidth = currentPage.clientWidth; // padding already in the page box
  const estHeight = estimateRenderedImageHeight(img, pageContentWidth, pageHeight);

  const spaceLeft = pageHeight - currentPage.scrollHeight;

  // 4) if it clearly doesn't fit the remaining space, move to a fresh page
  if (spaceLeft < estHeight) {
    const newPage = handleMoveBlockToNextPage(null, currentPage, pageHeight);

    // On an empty page, enforce a hard cap so it never exceeds a page visually
    const cap = pageHeight - 16;
    img.style.maxHeight = cap + 'px';

    // If we still don't know size (image still loading), re-run pagination after it loads
    if (!img.complete || img.naturalHeight === 0) {
      img.addEventListener('load', () => setPageBreak(), { once: true });
    }

    newPage.appendChild(block);
    fixFirstChildTopMargin(newPage);

    // very rare rounding guard
    if (overflows(newPage, pageHeight)) {
      img.style.maxHeight = Math.max(50, cap - 12) + 'px';
    }
    return newPage;
  }

  // 5) it fits the remaining space → append on current page
  currentPage.appendChild(block);
  fixFirstChildTopMargin(currentPage);

  // if image was not loaded when we estimated, re-paginate once it loads
  if (!img.complete || img.naturalHeight === 0) {
    img.addEventListener('load', () => setPageBreak(), { once: true });
  }
  return currentPage;
}

// Helper: estimate final rendered height (so we can decide current vs next page)
function estimateRenderedImageHeight(img, containerWidth, pageHeight) {
  const cap = pageHeight - 16; // same cap as CSS
  // If already loaded and has layout, use that
  if (img.complete && img.naturalWidth > 0) {
    // scale to fit container width (respecting max-width:100%)
    const scale = Math.min(1, containerWidth / img.naturalWidth);
    const h = img.naturalHeight * scale;
    return Math.min(h, cap);
  }
  // Not loaded yet → conservative upper bound so we don't place it into too-small space
  return cap;
}

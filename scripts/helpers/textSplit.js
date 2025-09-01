function handleTextSplitting(block, currentPage, pageHeight, contentBlocks, index) {
    console.log("Handling text block:", block.tagName);

    const spaceLeft = getCurrentPageSpaceLeft(currentPage, pageHeight);
    console.log("Space left decision: spaceLeft =", spaceLeft, "threshold = 10")

    const endPage = paginateTextBlockAcrossPages(block, currentPage, pageHeight);
    return endPage;
}

function paginateTextBlockAcrossPages(block, currentPage, pageHeight) {
  // Keep splitting the remaining text and spilling onto new pages until fully placed
  let page = currentPage;
  let remaining = block;

  while (remaining) {
    const { topPart, bottomPart } = splitTextBlock(remaining, page, pageHeight);

    if (topPart) {
      page.appendChild(topPart);
      fixFirstChildTopMargin(page);
    }

    if (bottomPart) {
      // move to a fresh page, but DON'T append the bottomPart yet;
      // we will split it again against the new page's height.
      page = handleMoveBlockToNextPage(null, page, pageHeight);
      remaining = bottomPart; // continue loop on the new page
    } else {
      remaining = null; // all placed
    }
  }
  return page; // the page we ended on
}


function splitTextBlock(textBlock, currentPage, pageHeight) {
    console.log("Trying to split text:", textBlock.textContent.substring(0, 50) + "...");

    const full = (textBlock.innerText || textBlock.textContent || '').trim();
    if (!full) return { topPart: textBlock, bottomPart: null };

    // Quick probe: does the whole thing fit?
    const probe = textBlock.cloneNode(true);
    currentPage.appendChild(probe);
    const fitsWhole = currentPage.scrollHeight <= pageHeight;
    probe.remove();
    if (fitsWhole) return { topPart: textBlock, bottomPart: null };

    const words = full.split(/\s+/);
    let lo = 1, hi = words.length, best = 0;

    // Binary search: largest prefix that fits on this page
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const candidate = words.slice(0, mid).join(' ');
      const testNode = textBlock.cloneNode(false);
      testNode.textContent = candidate;
      currentPage.appendChild(testNode);
      if (currentPage.scrollHeight <= pageHeight) {
        best = mid;
        testNode.remove();
        lo = mid + 1;
      } else {
        testNode.remove();
        hi = mid - 1;
      }
    }

    if (best === 0) {
      // No room on this page -> caller will move whole block to next page
      return { topPart: null, bottomPart: textBlock };
    }

    const topText = words.slice(0, best).join(' ');
    const bottomText = words.slice(best).join(' ');

    const topPart = textBlock.cloneNode(false);
    topPart.textContent = topText;

    const bottomPart = textBlock.cloneNode(false);
    bottomPart.textContent = bottomText;

    return { topPart, bottomPart };
}

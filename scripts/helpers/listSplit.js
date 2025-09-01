
function handleListSplitting(listEl, currentPage, pageHeight) {
  // Get the actual UL/OL to work with
  const srcList = (listEl.tagName === 'UL' || listEl.tagName === 'OL')
    ? listEl
    : listEl.querySelector('ul, ol');

  if (!srcList) return handleMoveBlockToNextPage(listEl, currentPage, pageHeight);

  const tag = srcList.tagName; // 'UL' or 'OL'
  const items = Array.from(srcList.children).filter(n => n.tagName === 'LI');

  // Start a new list on current page
  let page = currentPage;
  let curList = document.createElement(tag);
  page.appendChild(curList);

  for (let i = 0; i < items.length; i++) {
    const liClone = items[i].cloneNode(true);
    curList.appendChild(liClone);

    if (overflows(page, pageHeight)) {
      // remove and place on a new page
      curList.removeChild(liClone);

      // If putting this LI alone on an empty list still overflows, split the LI itself
      // (we’ll split by words but KEEP <li> wrapper)
      // Move to a fresh page first
      page = handleMoveBlockToNextPage(null, page, pageHeight);
      curList = document.createElement(tag);
      page.appendChild(curList);

      curList.appendChild(items[i].cloneNode(true));
      if (overflows(page, pageHeight)) {
        // Still too big → split LI across pages
        curList.removeChild(curList.lastElementChild);
        page = paginateListItemAcrossPages(items[i], curList, page, pageHeight, tag);
        // Start a fresh list for subsequent items on the final page we ended on
        curList = document.createElement(tag);
        page.appendChild(curList);
      }
    }
  }
  return page;
}

function paginateListItemAcrossPages(sourceLi, currentList, currentPage, pageHeight, tagName) {
  let page = currentPage;
  let listOnPage = currentList;
  let remaining = sourceLi;

  while (remaining) {
    const { topPart, bottomPart } = splitListItem(remaining, listOnPage, page, pageHeight);

    if (topPart) {
      listOnPage.appendChild(topPart);
    }

    if (bottomPart) {
      // new page + new list wrapper for the remainder
      page = handleMoveBlockToNextPage(null, page, pageHeight);
      listOnPage = document.createElement(tagName || 'UL');
      page.appendChild(listOnPage);
      remaining = bottomPart;
    } else {
      remaining = null;
    }
  }
  return page;
}

function splitListItem(li, currentList, currentPage, pageHeight) {
  const text = (li.innerText || li.textContent || '').trim();
  if (!text) return { topPart: li, bottomPart: null };

  // Quick check: full LI fits if appended
  const probe = li.cloneNode(true);
  currentList.appendChild(probe);
  const fitsWhole = !overflows(currentPage, pageHeight);
  currentList.removeChild(probe);
  if (fitsWhole) return { topPart: li, bottomPart: null };

  // Binary search on WORDS to find max prefix that fits
  const words = text.split(/\s+/);
  let lo = 1, hi = words.length, best = 0;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const chunk = words.slice(0, mid).join(' ');

    const testLi = li.cloneNode(false);
    testLi.textContent = chunk;
    currentList.appendChild(testLi);

    if (!overflows(currentPage, pageHeight)) {
      best = mid;
      currentList.removeChild(testLi);
      lo = mid + 1;
    } else {
      currentList.removeChild(testLi);
      hi = mid - 1;
    }
  }

  if (best === 0) {
    // No space left on this page; caller will move to a new page
    return { topPart: null, bottomPart: li };
  }

  const topLi = li.cloneNode(false);
  topLi.textContent = words.slice(0, best).join(' ');

  const bottomRemaining = words.slice(best).join(' ');
  const bottomLi = bottomRemaining ? (li.cloneNode(false)) : null;
  if (bottomLi) bottomLi.textContent = bottomRemaining;

  return { topPart: topLi, bottomPart: bottomLi };
}

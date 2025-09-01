// ---- helpers ----
function unwrapExistingPages(editor) {
  // console.log("Unwrapping existing pages ...");
  // Remove existing page wrappers andextract content
  const existingPages = Array.from(editor.querySelectorAll('.page'));
  if (!existingPages.length) return;

  const frag = document.createDocumentFragment();

  for (const page of existingPages) {
    // Extract all content from each page
    while (page.firstChild) {
      frag.appendChild(page.firstChild);
    }
    page.remove();
  }

  // Add all extracted content back to editor
  editor.appendChild(frag);
}

function normalizeTopLevel(editor) {
  // Convert loose text nodes to proper block elements
  // console.log("Normalizing top-level content ...");
  normalizeContainerDeep(editor);
}

function normalizeContainerDeep(node) {
  const nodes = Array.from(node.childNodes);
  for (const n of nodes) {
    if (n.nodeType === Node.TEXT_NODE && n.textContent.trim() !== '') {
      const p = document.createElement('p');
      p.textContent = n.textContent;
      node.replaceChild(p, n);
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      normalizeContainerDeep(n);  // recurse
    }
  }
}

function collectBlocks(root) {
  const out = [];
  Array.from(root.childNodes).forEach(node => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    if (isCompositeContainer(node)) {
      // unwrap children so nested stuff is seen
      out.push(...collectBlocks(node));
    } else {
      out.push(node);
    }
  });
  return out;
}

function isCompositeContainer(el) {
  if (el.tagName !== 'DIV') return false;
  // treat as composite if it only wraps block-level things
  return !!el.querySelector(':scope > ul, :scope > ol, :scope > table, :scope > p, :scope > div, :scope > img, :scope > blockquote, :scope > pre, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6');
}

function createNewPage(heightPx, pageNumber) {
  // Create a new page element
  console.log("---- Creating page", pageNumber);
  const page = document.createElement('div');
  page.className = 'page';
  page.style.height = heightPx + 'px';
  page.setAttribute('data-page', 'Page ' + pageNumber);
  return page;
}

function preprocessBlock(block, pageHeight) {
  // Preprocess blocks (handle images, etc.)
  // console.log("Preprocessing block:");
  const clonedBlock = block.cloneNode(true);

  // Handle images - scale them down if they too tall
  // const images = clonedBlock.querySelectorAll('img');
  // for (const img of images) {
  //     scaleImageToFitPage(img, pageHeight);
  //     console.log("After scaling, img width:", img.style.width, "offsetHeight:", img.offsetHeight);
  // }
  return clonedBlock;
}


function tryFitBlockInPage(page, block, pageHeight) {
  page.appendChild(block);
  const fits = page.scrollHeight <= pageHeight;

  // const fits = testPage.scrollHeight <= pageHeight;
  // Remove it immediately (we were just testing)
  page.removeChild(block);

  // console.log("Block height:", testPage.scrollHeight, "vs Page height:", pageHeight, "Fits:", fits);

  const canSplit = isTableElement(block) || isList(block);
  return { fits, canSplit };
}

function fixFirstChildTopMargin(page) {
    // Fix margin issues on first child
    const firstChild = page.firstElementChild;
    if (firstChild) {
        firstChild.style.marginTop = '0'; // // avoid margin-collapsing causing false overflow
    }
}

function isTableElement(element) {
    return element.tagName === 'TABLE' ||
           element.querySelector('table') !== null;
}

function isTextBlock(block) {
    return block.tagName === 'DIV' || block.tagName === 'P';
}

function isList(element) {
    return element.tagName === 'UL' || element.tagName === 'OL' ||
           element.querySelector('ul, ol') !== null;
}

function isImageBlock(el) {
  return el.tagName === 'IMG' || el.querySelector('img');
}

function handleBlockThatDoesntFit(block, currentPage, pageHeight, contentBlocks, index) {
    if (isTableElement(block)) {
        return handleTableSplitting(block, currentPage, pageHeight, contentBlocks, index);
    } else if (isList(block)) {
        return handleListSplitting(block, currentPage, pageHeight);
    } else if (isTextBlock(block)) {
        return handleTextSplitting(block, currentPage, pageHeight, contentBlocks, index);
    } else if (isImageBlock(block)) {
        return handleImageBlock(block, currentPage, pageHeight);
    } else {
        return handleMoveBlockToNextPage(block, currentPage, pageHeight);
    }
}

function handleMoveBlockToNextPage(block, currentPage, pageHeight) {
    console.log("Moving block to next page:");

    currentPageNumber++;
    newPage = createNewPage(pageHeight, currentPageNumber);
    editor.appendChild(newPage);

    if (block) {
        newPage.appendChild(block);
        fixFirstChildTopMargin(newPage);
    }
    // update globals and also return for the caller
    currentPage = newPage;
    window.currentPage = newPage;
    window.currentPageNumber = currentPageNumber;
    return newPage;
}

// ############################################################

function overflows(el, heightPx) {
  return el.scrollHeight > heightPx;
}

function getCurrentPageSpaceLeft(page, pageHeight) {
    const currentHeight = page.scrollHeight;
    const spaceLeft = pageHeight - currentHeight;
    console.log(`Current page height: ${currentHeight}, Page limit: ${pageHeight}, Space left: ${spaceLeft}`);
    return spaceLeft;
}

function placeCursorMarker() {
  const sel = window.getSelection();
  if (!sel.rangeCount) return null;

  const range = sel.getRangeAt(0);
  const marker = document.createElement('span');
  marker.id = 'cursor-marker';
  marker.style.display = 'inline-block';
  marker.style.width = '0';
  marker.style.height = '1em'; // gives it some height to measure
  marker.textContent = '\u200B'; // zero-width space

  range.insertNode(marker);

  // Save offset relative to editor scroll
  const editor = document.getElementById('editor');
  const rect = marker.getBoundingClientRect();
  const editorRect = editor.getBoundingClientRect();
  const offset = rect.top - editorRect.top + editor.scrollTop;

  return { markerId: marker.id, offset };
}

function restoreCursorMarker(saved) {
  if (!saved) return;
  const marker = document.getElementById(saved.markerId);
  if (!marker) return;

  const sel = window.getSelection();
  const range = document.createRange();
  range.setStartAfter(marker);
  range.collapse(true);

  sel.removeAllRanges();
  sel.addRange(range);

  // Smoothly restore scroll position
  const editor = document.getElementById('editor');
  const rect = marker.getBoundingClientRect();
  const editorRect = editor.getBoundingClientRect();
  const currentOffset = rect.top - editorRect.top + editor.scrollTop;

  // const delta = currentOffset - saved.offset;
  // editor.scrollTop += delta; // adjust scroll so caret Y stays consistent

  marker.scrollIntoView({ block: 'nearest' });

  marker.remove();
}

let currentPage;
let currentPageNumber;
let editor;

function formatText(command) {
    document.execCommand(command, false, null);
}

function insertTable() {
    const table = `
        <table border="1" style="width: 100%; margin: 10px 0;">
            <tr>
                <td>Cell 1</td>
                <td>Cell 2</td>
            </tr>
            <tr>
                <td>Cell 3</td>
                <td>Cell 4</td>
            </tr>
        </table>
    `;
    document.execCommand('insertHTML', false, table);
}

function insertList(type) {
    const selection = window.getSelection();
    const range = selection.getRangeAt(0);

    const list = document.createElement(type);
    const listItem = document.createElement('li');
    listItem.textContent = 'List item';
    list.appendChild(listItem);

    range.deleteContents();
    range.insertNode(list);

    // Create a new list item and set cursor inside it
    const newItem = document.createElement('li');
    newItem.appendChild(document.createElement('br'));
    list.appendChild(newItem);

    // Set cursor to the new item
    const newRange = document.createRange();
    newRange.setStart(newItem, 0);
    newRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(newRange);
}

function insertImage() {
    const imageUrl = prompt('Please enter the image URL:');
    if (imageUrl) {
        const img = `<img src="${imageUrl}" alt="Inserted image" style="max-width: 100%; height: auto;">`;
        document.execCommand('insertHTML', false, img);
    }
}

window.addEventListener('DOMContentLoaded', () => {
  editor = document.getElementById('editor');

  editor.addEventListener('focus', function () {
    if (editor.textContent === 'Start typing here...') {
      editor.textContent = '';
    }
  }, { once: true });

    // Debounce helper
  function debounce(fn, delay = 200) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), delay);
    };
  }

  // Auto paginate whenever user types/pastes
  editor.addEventListener('input', debounce(() => {
    setPageBreak();
  }, 1000));

});

function setPageBreak() {
    // Save caret + scroll offset
    const saved = placeCursorMarker();
    // Save scrollTop BEFORE clearing/rebuilding
    const oldScrollTop = editor.scrollTop;

    editor = document.getElementById('editor');
    const pageHeight = parseInt(document.getElementById('pageHeight').value);

    console.log("page height:", pageHeight);
    // TODO: implement page break

    // 1) unwrap previous runs so we always start from raw content
    unwrapExistingPages(editor);

    // 2) normalize: turn stray text nodes into <p> so everything is a block
    normalizeTopLevel(editor);

    // Step 3: Get all content blocks in order
    const contentBlocks = collectBlocks(editor);

    // 4) clear editor, begin first page for pagination
    editor.innerHTML = '';
    editor.style.setProperty('--page-height', pageHeight + 'px');

    // Step 5: Create pages and distribute content
    currentPageNumber = 1;
    currentPage = createNewPage(pageHeight, currentPageNumber);
    editor.appendChild(currentPage);

    // 5) place blocks one-by-one; if it doesn't fit, push to next page
    for (let i = 0; i < contentBlocks.length; i++) {
        const block = contentBlocks[i];
        console.log(`Processing block ${i} of ${contentBlocks.length}, type: ${block.tagName}`);

        const processedBlock = preprocessBlock(block, pageHeight);

        // Try to fit the block in current page
        const fitResult = tryFitBlockInPage(currentPage, processedBlock, pageHeight);

        console.log("Block", i, "fits:", fitResult.fits, "Block type:", block.tagName, "page:", currentPageNumber);

        if (fitResult.fits) {
            // Block fits, add it to current page
            currentPage.appendChild(processedBlock);
            fixFirstChildTopMargin(currentPage);

            // Check if page is now full after adding this block
            // const spaceAfterAdding = pageHeight - currentPage.scrollHeight;
            // console.log("After adding block, space left:", spaceAfterAdding);

        } else {
            // debugger;
            console.log("Block ", block.tagName, "does NOT fit in page:", currentPageNumber);
            // Block doesn't fit
            const maybeNewPage = handleBlockThatDoesntFit(processedBlock, currentPage, pageHeight, contentBlocks, i);
            if (maybeNewPage) currentPage = maybeNewPage;
        }
    }

    console.log("Total pages created:", currentPageNumber);
    console.log("Content blocks processed:", contentBlocks.length);

    // Restore caret + smooth scroll
    restoreCursorMarker(saved);
    // Restore previous scrollTop
    editor.scrollTop = oldScrollTop;

}

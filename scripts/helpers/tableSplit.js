function handleTableSplitting(block, currentPage, pageHeight, contentBlocks, index) {
    console.log("Handling table splitting");

    // const { topPart, bottomPart } = splitTable(block, currentPage, pageHeight);

    // if (topPart) {
    //   currentPage.appendChild(topPart);
    // }

    // if (bottomPart) {
    //   const newPage = handleMoveBlockToNextPage(bottomPart, currentPage, pageHeight);
    //   return newPage;
    // }
    // return currentPage;
    const endPage = paginateTableAcrossPages(block, currentPage, pageHeight);
    return endPage
}


function paginateTableAcrossPages(tableContainer, currentPage, pageHeight) {
  const table = (tableContainer.tagName === 'TABLE')
    ? tableContainer
    : tableContainer.querySelector('table');

  if (!table) {
    // No table found; just move container
    return handleMoveBlockToNextPage(tableContainer, currentPage, pageHeight);
  }

  // Collect header and body rows from source table
  const thead = table.tHead ? table.tHead.cloneNode(true) : null;
  const bodyRows = table.tBodies.length ? Array.from(table.tBodies[0].rows) : [];

  // Capture column widths to keep pages aligned
  const colWidths = captureColumnWidths(table);

  let page = currentPage;
  let i = 0;

  while (i < bodyRows.length) {
    // Create new table skeleton on the current page
    const pageTable = createTableSkeletonFromSource(thead, colWidths);
    page.appendChild(pageTable);

    const tbody = pageTable.tBodies[0];

    // Try to pack as many rows as fit
    while (i < bodyRows.length) {
      const row = bodyRows[i].cloneNode(true);
      tbody.appendChild(row);

      if (overflows(page, pageHeight)) {
        // This row caused overflow; remove it and break to new page
        tbody.removeChild(row);

        // Edge case: if table is empty (no row fit) on a fresh page,
        // we still place the single row and mark it as too tall.
        if (tbody.rows.length === 0) {
          tbody.appendChild(row);
          if (overflows(page, pageHeight)) {
            //pageTable.classList.add('row-too-tall');
          }
          i++; // consume it anyway to avoid infinite loop
        }
        break;
      } else {
        i++; // row fit, continue
      }
    }

    if (i < bodyRows.length) {
      // More rows remain → new page (empty) and continue loop
      page = handleMoveBlockToNextPage(null, page, pageHeight);
    }
  }

  return page; // return the page we ended on
}

// Copy <thead> and fixed column widths so layout stays consistent across pages
function createTableSkeletonFromSource(theadClone, colWidths) {
  const t = document.createElement('table');
  t.style.width = '100%';
  t.style.borderCollapse = 'collapse';

  // Apply a <colgroup> with fixed widths (prevents width jitter page-to-page)
  if (colWidths && colWidths.length) {
    const cg = document.createElement('colgroup');
    colWidths.forEach(w => {
      const col = document.createElement('col');
      col.style.width = w + 'px';
      cg.appendChild(col);
    });
    t.appendChild(cg);
  }

  if (theadClone) t.appendChild(theadClone.cloneNode(true));

  const tb = document.createElement('tbody');
  t.appendChild(tb);
  return t;
}

// Measure widths from the first visible row (or header) of the original table
function captureColumnWidths(srcTable) {
  const sampleRow =
    (srcTable.tHead && srcTable.tHead.rows[0]) ||
    (srcTable.tBodies.length && srcTable.tBodies[0].rows[0]);

  if (!sampleRow) return [];

  const widths = [];
  const cells = Array.from(sampleRow.cells);
  cells.forEach(cell => {
    const rect = cell.getBoundingClientRect();
    widths.push(Math.max(0, Math.round(rect.width)));
  });
  return widths;
}

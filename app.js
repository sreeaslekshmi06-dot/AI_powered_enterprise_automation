import { dbSchema } from './database.js';
import { parseAndExecute } from './nlpEngine.js';

// Global variables to hold active states
let currentChartInstance = null;
let currentQueryResult = null;
let currentSortColumn = null;
let isAscendingSort = true;

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide icons
  lucide.createIcons();

  // Render Schema Explorer
  renderSchemaExplorer();

  // Bind Event Listeners
  setupEventListeners();
});

// 1. Renders the Interactive Database Schema Explorer in the left sidebar
function renderSchemaExplorer() {
  const container = document.getElementById('schema-list-container');
  if (!container) return;

  container.innerHTML = '';

  Object.keys(dbSchema).forEach(tableName => {
    const tableData = dbSchema[tableName];
    
    // Create card element
    const card = document.createElement('div');
    card.className = 'table-schema-card';
    
    // Create header element
    const header = document.createElement('div');
    header.className = 'table-header';
    header.innerHTML = `
      <h4>${tableName}</h4>
      <div style="display: flex; align-items: center; gap: 8px;">
        <span>${tableData.columns.length} cols</span>
        <i data-lucide="chevron-right"></i>
      </div>
    `;
    
    // Create body element
    const body = document.createElement('div');
    body.className = 'table-body';
    
    // Build description
    const desc = document.createElement('div');
    desc.className = 'table-desc';
    desc.textContent = tableData.description;
    body.appendChild(desc);
    
    // Build columns list
    tableData.columns.forEach(col => {
      const colEl = document.createElement('div');
      colEl.className = 'column-item';
      colEl.innerHTML = `
        <div class="col-meta">
          <span class="col-name">${col.name}</span>
          <span class="col-desc">${col.description}</span>
          ${col.key ? `<span class="col-key">${col.key}</span>` : ''}
        </div>
        <span class="col-type">${col.type}</span>
      `;
      body.appendChild(colEl);
    });

    card.appendChild(header);
    card.appendChild(body);
    
    // Collapsible logic
    header.addEventListener('click', () => {
      card.classList.toggle('open');
      const icon = header.querySelector('[data-lucide]');
      if (card.classList.contains('open')) {
        card.setAttribute('data-open', 'true');
      } else {
        card.removeAttribute('data-open');
      }
    });

    container.appendChild(card);
  });

  // Re-run lucide to render chevron icons in the explorer
  lucide.createIcons();
}

// 2. Setup all page event listeners
function setupEventListeners() {
  const form = document.getElementById('nlp-query-form');
  const searchInput = document.getElementById('nlp-search-input');
  const suggestionBtns = document.querySelectorAll('.suggestion-btn');
  const copyBtn = document.getElementById('copy-query-btn');
  const chartTypeDropdown = document.getElementById('chart-type-selector');

  // Query execution submission handler
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = searchInput.value;
    if (query) handleQueryExecution(query);
  });

  // Quick suggestions click triggers search
  suggestionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const query = btn.getAttribute('data-query');
      searchInput.value = query;
      handleQueryExecution(query);
    });
  });

  // Copy SQL button logic
  copyBtn.addEventListener('click', () => {
    const codeEl = document.getElementById('sql-display-code');
    const sqlText = codeEl.textContent;
    navigator.clipboard.writeText(sqlText).then(() => {
      const textSpan = copyBtn.querySelector('span');
      const originalText = textSpan.textContent;
      textSpan.textContent = 'Copied!';
      copyBtn.style.color = '#10b981'; // Green color text
      
      setTimeout(() => {
        textSpan.textContent = originalText;
        copyBtn.style.color = '';
      }, 2000);
    });
  });

  // Chart type dropdown selector
  chartTypeDropdown.addEventListener('change', (e) => {
    if (currentQueryResult && currentQueryResult.chartConfig) {
      updateChartType(e.target.value);
    }
  });
}

// 3. Main runner translating & rendering query details
function handleQueryExecution(naturalQuery) {
  const loadingScreen = document.getElementById('results-loading-screen');
  const emptyState = document.getElementById('results-empty-state');
  const contentWrapper = document.getElementById('results-content-wrapper');
  const translatorPanel = document.getElementById('sql-translator-panel');
  const executeBtn = document.getElementById('execute-btn');

  // Trigger loading UI
  loadingScreen.style.display = 'flex';
  executeBtn.disabled = true;
  executeBtn.style.opacity = '0.7';

  // Introduce a short artificial loading state to look intelligent and execute queries smoothly
  setTimeout(() => {
    try {
      const result = parseAndExecute(naturalQuery);
      currentQueryResult = result;
      currentSortColumn = null; // Reset sorting column

      // Update UI panels visibility
      loadingScreen.style.display = 'none';
      emptyState.style.display = 'none';
      contentWrapper.style.display = 'grid'; // display as grid
      translatorPanel.style.display = 'block';
      executeBtn.disabled = false;
      executeBtn.style.opacity = '1';

      // 1. Populate SQL translator block
      document.getElementById('sql-display-code').textContent = result.sql;
      document.getElementById('sql-explanation-desc').innerHTML = `<strong>Explanation:</strong> ${result.explanation}`;

      // 2. Populate Metrics panel
      document.getElementById('metric-exec-time').textContent = `${result.metrics.executionTimeMs}ms`;
      document.getElementById('metric-rows-scanned').textContent = result.metrics.rowsScanned;
      document.getElementById('metric-cache-hit').textContent = result.metrics.cacheHit ? 'YES' : 'NO';

      // 3. Render raw dataset grid table
      renderDataTable(result.columns, result.data);

      // Update row count indicator
      document.getElementById('rows-count-indicator').textContent = `${result.data.length} row${result.data.length === 1 ? '' : 's'}`;

      // 4. Render Insights checklist on right sidebar
      renderInsights(result.insights);

      // 5. Select default chart type in dropdown and render it
      const chartSelector = document.getElementById('chart-type-selector');
      const chartContainer = document.querySelector('.chart-card-panel');
      
      if (result.chartConfig) {
        chartContainer.style.display = 'flex';
        chartSelector.value = result.chartConfig.type;
        renderChart(result.chartConfig);
      } else {
        chartContainer.style.display = 'none';
        if (currentChartInstance) {
          currentChartInstance.destroy();
          currentChartInstance = null;
        }
      }

    } catch (err) {
      console.error(err);
      loadingScreen.style.display = 'none';
      executeBtn.disabled = false;
      executeBtn.style.opacity = '1';
      alert('An error occurred during SQL translation. Please check the query and try again.');
    }
  }, 750);
}

// 4. Render dynamic data grid table
function renderDataTable(columns, rows) {
  const headerRow = document.getElementById('table-header-row');
  const bodyRows = document.getElementById('table-body-rows');

  headerRow.innerHTML = '';
  bodyRows.innerHTML = '';

  // Render headers
  columns.forEach(colName => {
    const th = document.createElement('th');
    th.className = 'sortable';
    th.innerHTML = `
      <div style="display: flex; align-items: center; gap: 6px;">
        <span>${formatHeaderName(colName)}</span>
        <i data-lucide="arrow-up-down" style="width: 12px; height: 12px; opacity: 0.5;"></i>
      </div>
    `;
    
    // Sorting event
    th.addEventListener('click', () => {
      sortTable(colName);
    });

    headerRow.appendChild(th);
  });

  // Render cell rows
  rows.forEach(rowData => {
    const tr = document.createElement('tr');
    columns.forEach(colName => {
      const td = document.createElement('td');
      let val = rowData[colName];
      
      // Formatting visual helpers
      if (typeof val === 'number') {
        if (colName.includes('amount') || colName.includes('price') || colName.includes('spent') || colName.includes('revenue') || colName.includes('sales')) {
          td.textContent = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
          td.style.fontFamily = 'var(--font-mono)';
        } else {
          td.textContent = val;
          td.style.fontFamily = 'var(--font-mono)';
        }
      } else {
        td.textContent = val !== undefined ? val : '-';
      }
      tr.appendChild(td);
    });
    bodyRows.appendChild(tr);
  });

  lucide.createIcons();
}

// Helper: Format column names for humans
function formatHeaderName(name) {
  return name.split('_')
             .map(word => word.charAt(0).toUpperCase() + word.slice(1))
             .join(' ');
}

// 5. Handles column-based data sorting
function sortTable(column) {
  if (!currentQueryResult) return;

  if (currentSortColumn === column) {
    isAscendingSort = !isAscendingSort;
  } else {
    currentSortColumn = column;
    isAscendingSort = true;
  }

  // Sort rows data array
  currentQueryResult.data.sort((a, b) => {
    const valA = a[column];
    const valB = b[column];

    if (typeof valA === 'number' && typeof valB === 'number') {
      return isAscendingSort ? valA - valB : valB - valA;
    }
    
    // Fallback as string comparisons
    const strA = String(valA).toLowerCase();
    const strB = String(valB).toLowerCase();
    return isAscendingSort 
      ? strA.localeCompare(strB) 
      : strB.localeCompare(strA);
  });

  // Re-render
  renderDataTable(currentQueryResult.columns, currentQueryResult.data);
}

// 6. Renders Chart.js visualization
function renderChart(config) {
  const ctx = document.getElementById('insights-chart-canvas').getContext('2d');

  // Reset/Destroy existing charts
  if (currentChartInstance) {
    currentChartInstance.destroy();
  }

  // Inject default custom chart configuration theme adjustments for dark mode
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: config.type === 'pie' || config.type === 'doughnut' || config.type === 'polarArea',
        position: 'right',
        labels: {
          color: '#94a3b8',
          font: { family: 'Plus Jakarta Sans', size: 11 },
          padding: 16
        }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleFont: { family: 'Plus Jakarta Sans', weight: '600' },
        bodyFont: { family: 'Plus Jakarta Sans' },
        borderColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        display: config.type !== 'pie' && config.type !== 'doughnut' && config.type !== 'polarArea',
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
        ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 10 } }
      },
      y: {
        display: config.type !== 'pie' && config.type !== 'doughnut' && config.type !== 'polarArea',
        grid: { color: 'rgba(255, 255, 255, 0.04)' },
        ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 10 } }
      }
    }
  };

  currentChartInstance = new Chart(ctx, {
    type: config.type,
    data: config.datasets ? config : {
      labels: config.labels,
      datasets: config.datasets
    },
    options: options
  });
}

// 7. Modifies the chart display type dynamically from dropdown menu
function updateChartType(newType) {
  if (!currentChartInstance || !currentQueryResult || !currentQueryResult.chartConfig) return;

  const config = currentQueryResult.chartConfig;
  
  // Clone dataset and update visuals if pie/doughnut/polar vs bars/lines
  const updatedDatasets = config.datasets.map(dataset => {
    const ds = { ...dataset };
    if (newType === 'pie' || newType === 'doughnut' || newType === 'polarArea') {
      ds.backgroundColor = [
        'rgba(99, 102, 241, 0.8)',
        'rgba(139, 92, 246, 0.8)',
        'rgba(236, 72, 153, 0.8)',
        'rgba(16, 185, 129, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(239, 68, 68, 0.8)'
      ];
      ds.borderColor = 'rgba(255, 255, 255, 0.1)';
      ds.borderWidth = 1.5;
    } else if (newType === 'line') {
      ds.backgroundColor = 'rgba(99, 102, 241, 0.1)';
      ds.borderColor = '#6366f1';
      ds.borderWidth = 3;
      ds.fill = true;
      ds.tension = 0.35;
    } else {
      ds.backgroundColor = 'rgba(99, 102, 241, 0.75)';
      ds.borderColor = '#6366f1';
      ds.borderWidth = 1.5;
    }
    return ds;
  });

  const updatedConfig = {
    type: newType,
    labels: config.labels,
    datasets: updatedDatasets
  };

  renderChart(updatedConfig);
}

// 8. Render AI Business Insights list on the right sidebar
function renderInsights(insights) {
  const container = document.getElementById('insights-list-container');
  if (!container) return;

  container.innerHTML = '';

  if (!insights || insights.length === 0) {
    container.innerHTML = `
      <div class="insight-card" style="border-style: dashed; justify-content: center; align-items: center; text-align: center; color: var(--text-muted);">
        <span>No insights generated.</span>
      </div>
    `;
    return;
  }

  insights.forEach(insight => {
    // Process markdown strong notation (**text**) in insights
    let formattedText = insight.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    const card = document.createElement('div');
    card.className = 'insight-card';
    card.innerHTML = `
      <div class="insight-icon-container">
        <i data-lucide="sparkles" style="width: 16px; height: 16px;"></i>
      </div>
      <div class="insight-content">
        <span>${formattedText}</span>
      </div>
    `;
    container.appendChild(card);
  });

  lucide.createIcons();
}

// switchTab function removed. Both elements are shown simultaneously.

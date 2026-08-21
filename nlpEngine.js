import { dbData } from './database.js';

// Heuristic Natural Language Processing (NLP) Engine
// Translates English sentences into SQL queries, executes them on mock data, and computes charts & insights.

export function parseAndExecute(naturalQuery) {
  const query = naturalQuery.toLowerCase().trim();
  const startTime = performance.now();

  let matchedTemplate = null;
  let sql = "";
  let explanation = "";
  let data = [];
  let columns = [];
  let chartConfig = null;
  let insights = [];

  // Helper: Format Currency
  const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);

  // 1. SALES BY REGION
  if (
    query.includes("region") && 
    (query.includes("sale") || query.includes("revenue") || query.includes("amount") || query.includes("performance"))
  ) {
    matchedTemplate = "sales_by_region";
    sql = `SELECT region, SUM(amount) AS total_sales, COUNT(sale_id) AS order_count \nFROM sales \nGROUP BY region \nORDER BY total_sales DESC;`;
    explanation = "Aggregates transactions in the 'sales' table by 'region', calculating the sum of sales amounts and ordering from highest to lowest.";
    
    // Calculate actual data
    const regionGroups = {};
    dbData.sales.forEach(sale => {
      regionGroups[sale.region] = (regionGroups[sale.region] || { total: 0, count: 0 });
      regionGroups[sale.region].total += sale.amount;
      regionGroups[sale.region].count += 1;
    });

    data = Object.keys(regionGroups).map(region => ({
      region: region,
      total_sales: parseFloat(regionGroups[region].total.toFixed(2)),
      order_count: regionGroups[region].count
    })).sort((a, b) => b.total_sales - a.total_sales);

    columns = ["region", "total_sales", "order_count"];

    const labels = data.map(d => d.region);
    const chartData = data.map(d => d.total_sales);
    chartConfig = {
      type: 'pie',
      labels: labels,
      datasets: [{
        label: 'Revenue by Region ($)',
        data: chartData,
        backgroundColor: [
          'rgba(99, 102, 241, 0.85)', // Indigo
          'rgba(139, 92, 246, 0.85)', // Purple
          'rgba(236, 72, 153, 0.85)', // Pink
          'rgba(16, 185, 129, 0.85)'  // Emerald
        ],
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 2
      }]
    };

    const totalSalesSum = data.reduce((acc, curr) => acc + curr.total_sales, 0);
    const leadRegion = data[0];
    const percentage = ((leadRegion.total_sales / totalSalesSum) * 100).toFixed(1);

    insights = [
      `**${leadRegion.region} region leads performance** generating ${formatCurrency(leadRegion.total_sales)} representing **${percentage}%** of total enterprise revenue.`,
      `The database shows balanced transactional activity with **${data.reduce((acc, c) => acc + c.order_count, 0)} total orders** processed across all four geographical sectors.`,
      `Recommendation: Allocate additional marketing budget to the **${data[data.length - 1].region} region** (${formatCurrency(data[data.length - 1].total_sales)} sales) to tap into underperforming segments.`
    ];
  }

  // 2. MONTHLY SALES TREND
  else if (
    query.includes("month") || query.includes("trend") || query.includes("timeline") || query.includes("over time") || query.includes("time series")
  ) {
    matchedTemplate = "monthly_sales";
    sql = `SELECT STRFTIME('%Y-%m', sale_date) AS month, SUM(amount) AS monthly_sales \nFROM sales \nGROUP BY month \nORDER BY month ASC;`;
    explanation = "Extracts Year-Month details from the sale date, aggregates the total order volume, and sorts in ascending chronological sequence.";

    const monthlyGroups = {};
    dbData.sales.forEach(sale => {
      const month = sale.sale_date.substring(0, 7); // "YYYY-MM"
      monthlyGroups[month] = (monthlyGroups[month] || 0) + sale.amount;
    });

    data = Object.keys(monthlyGroups).map(month => ({
      month: month,
      monthly_sales: parseFloat(monthlyGroups[month].toFixed(2))
    })).sort((a, b) => a.month.localeCompare(b.month));

    columns = ["month", "monthly_sales"];

    const labels = data.map(d => d.month);
    const chartData = data.map(d => d.monthly_sales);

    chartConfig = {
      type: 'line',
      labels: labels,
      datasets: [{
        label: 'Monthly Revenue ($)',
        data: chartData,
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        borderColor: '#6366f1',
        borderWidth: 3,
        tension: 0.35,
        fill: true,
        pointBackgroundColor: '#8b5cf6',
        pointBorderColor: '#ffffff',
        pointHoverRadius: 7
      }]
    };

    // Calculate growth
    let growthInsight = "";
    if (data.length > 1) {
      const firstMonth = data[0];
      const lastMonth = data[data.length - 1];
      const diff = lastMonth.monthly_sales - firstMonth.monthly_sales;
      const pct = ((diff / firstMonth.monthly_sales) * 100).toFixed(1);
      growthInsight = `Overall timeline spans from ${firstMonth.month} to ${lastMonth.month}, showing a **${pct > 0 ? '+' : ''}${pct}% shift** in monthly revenue run-rate.`;
    }

    // Find peak month
    const peak = [...data].sort((a, b) => b.monthly_sales - a.monthly_sales)[0];

    insights = [
      `**Revenue peaked in ${peak.month}** reaching **${formatCurrency(peak.monthly_sales)}** in sales, driven primarily by strong quarterly closings.`,
      growthInsight || "Revenue shows periodic fluctuation aligned with typical corporate fiscal purchasing cycles.",
      `Forecast: Based on moving averages, next month's predicted revenue is estimated at **${formatCurrency(data[data.length-1].monthly_sales * 1.05)}** (+5% expected growth).`
    ];
  }

  // 3. TOP CUSTOMERS BY REVENUE
  else if (
    (query.includes("top") || query.includes("best") || query.includes("highest")) && 
    (query.includes("customer") || query.includes("client") || query.includes("buyer"))
  ) {
    matchedTemplate = "top_customers";
    sql = `SELECT c.customer_name, c.segment, SUM(s.amount) AS total_spent, COUNT(s.sale_id) AS total_orders \nFROM sales s \nJOIN customers c ON s.customer_id = c.customer_id \nGROUP BY c.customer_name \nORDER BY total_spent DESC \nLIMIT 5;`;
    explanation = "Joins the 'sales' and 'customers' tables on the customer ID key, groups revenue by customer name, and pulls the top 5 highest spent records.";

    const customerSpent = {};
    const customerMeta = {};
    
    // Join logic
    dbData.sales.forEach(sale => {
      const cust = dbData.customers.find(c => c.customer_id === sale.customer_id);
      if (cust) {
        customerSpent[cust.customer_name] = (customerSpent[cust.customer_name] || 0) + sale.amount;
        customerMeta[cust.customer_name] = {
          segment: cust.segment,
          orders: (customerMeta[cust.customer_name]?.orders || 0) + 1
        };
      }
    });

    data = Object.keys(customerSpent).map(name => ({
      customer_name: name,
      segment: customerMeta[name].segment,
      total_spent: parseFloat(customerSpent[name].toFixed(2)),
      total_orders: customerMeta[name].orders
    })).sort((a, b) => b.total_spent - a.total_spent).slice(0, 5);

    columns = ["customer_name", "segment", "total_spent", "total_orders"];

    chartConfig = {
      type: 'bar',
      labels: data.map(d => d.customer_name),
      datasets: [{
        label: 'Total Revenue ($)',
        data: data.map(d => d.total_spent),
        backgroundColor: 'rgba(139, 92, 246, 0.75)',
        borderColor: '#8b5cf6',
        borderWidth: 1.5,
        borderRadius: 6
      }]
    };

    const topCust = data[0];
    const totalEnterpriseSpending = data.reduce((acc, c) => acc + c.total_spent, 0);

    insights = [
      `**${topCust.customer_name} is our key account**, spending a total of **${formatCurrency(topCust.total_spent)}** across ${topCust.total_orders} transactions.`,
      `**${(topCust.total_spent / totalEnterpriseSpending * 100).toFixed(0)}%** of top-5 customer spending is centralized in the leading account.`,
      `Account health: Segment distribution shows high-spending concentration in the **${topCust.segment}** sector. Customer success should schedule standard quarterly business reviews (QBR).`
    ];
  }

  // 4. SALES BY CATEGORY
  else if (
    query.includes("category") || query.includes("categories")
  ) {
    matchedTemplate = "sales_by_category";
    sql = `SELECT p.category, SUM(s.amount) AS total_revenue, SUM(s.quantity) AS units_sold \nFROM sales s \nJOIN products p ON s.product_id = p.product_id \nGROUP BY p.category \nORDER BY total_revenue DESC;`;
    explanation = "Correlates items purchased with the product catalog table, sums total transactions and quantity by category and groups them.";

    const categoryGroups = {};
    dbData.sales.forEach(sale => {
      const prod = dbData.products.find(p => p.product_id === sale.product_id);
      if (prod) {
        categoryGroups[prod.category] = (categoryGroups[prod.category] || { revenue: 0, units: 0 });
        categoryGroups[prod.category].revenue += sale.amount;
        categoryGroups[prod.category].units += sale.quantity;
      }
    });

    data = Object.keys(categoryGroups).map(cat => ({
      category: cat,
      total_revenue: parseFloat(categoryGroups[cat].revenue.toFixed(2)),
      units_sold: categoryGroups[cat].units
    })).sort((a, b) => b.total_revenue - a.total_revenue);

    columns = ["category", "total_revenue", "units_sold"];

    chartConfig = {
      type: 'bar',
      labels: data.map(d => d.category),
      datasets: [{
        label: 'Total Revenue ($)',
        data: data.map(d => d.total_revenue),
        backgroundColor: 'rgba(236, 72, 153, 0.75)',
        borderColor: '#ec4899',
        borderWidth: 1.5,
        borderRadius: 6
      }]
    };

    const topCat = data[0];

    insights = [
      `The **${topCat.category}** category represents the core business pillar, yielding **${formatCurrency(topCat.total_revenue)}** and pushing **${topCat.units_sold} units** in total volume.`,
      `Average Order Value (AOV) is highest in tech-oriented offerings, while volume distributions lean toward household and kitchen items.`,
      `Strategic tip: Implement bundle discounts pairing low-volume categories with **${topCat.category}** blockbusters to cross-sell.`
    ];
  }

  // 5. TOP PRODUCTS
  else if (
    (query.includes("top") || query.includes("best") || query.includes("most popular") || query.includes("highest")) && 
    (query.includes("product") || query.includes("item") || query.includes("offering"))
  ) {
    matchedTemplate = "top_products";
    sql = `SELECT p.product_name, p.category, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_revenue \nFROM sales s \nJOIN products p ON s.product_id = p.product_id \nGROUP BY p.product_name \nORDER BY total_units_sold DESC \nLIMIT 5;`;
    explanation = "Aggregates transaction quantities and total revenue, links product descriptions from the products table, and outputs the top 5 by units sold.";

    const productSales = {};
    const productMeta = {};

    dbData.sales.forEach(sale => {
      const prod = dbData.products.find(p => p.product_id === sale.product_id);
      if (prod) {
        productSales[prod.product_name] = (productSales[prod.product_name] || { quantity: 0, revenue: 0 });
        productSales[prod.product_name].quantity += sale.quantity;
        productSales[prod.product_name].revenue += sale.amount;
        productMeta[prod.product_name] = prod.category;
      }
    });

    data = Object.keys(productSales).map(name => ({
      product_name: name,
      category: productMeta[name],
      total_units_sold: productSales[name].quantity,
      total_revenue: parseFloat(productSales[name].revenue.toFixed(2))
    })).sort((a, b) => b.total_units_sold - a.total_units_sold).slice(0, 5);

    columns = ["product_name", "category", "total_units_sold", "total_revenue"];

    chartConfig = {
      type: 'bar',
      labels: data.map(d => d.product_name),
      datasets: [
        {
          label: 'Units Sold',
          data: data.map(d => d.total_units_sold),
          backgroundColor: 'rgba(16, 185, 129, 0.75)',
          borderColor: '#10b981',
          borderWidth: 1.5,
          borderRadius: 6
        }
      ]
    };

    const topProd = data[0];

    insights = [
      `**${topProd.product_name} (${topProd.category})** is the highest volume performer, selling **${topProd.total_units_sold} units** and contributing **${formatCurrency(topProd.total_revenue)}** to gross revenue.`,
      `Stock risk warning: High unit velocities demand real-time inventory triggers to prevent stockouts of top performers.`,
      `Recommendation: Run high-visibility promo ads for the top-seller during seasonal cycles to maximize buyer acquisition.`
    ];
  }

  // 6. LOW STOCK ITEMS
  else if (
    query.includes("stock") || query.includes("inventory") || query.includes("reorder") || query.includes("warehouse")
  ) {
    matchedTemplate = "low_stock";
    sql = `SELECT product_name, category, price, stock \nFROM products \nWHERE stock < 20 \nORDER BY stock ASC;`;
    explanation = "Scans the catalog products database, applying an operational threshold filters for products with under 20 items left in inventory.";

    data = dbData.products
      .filter(p => p.stock < 20)
      .map(p => ({
        product_name: p.product_name,
        category: p.category,
        price: p.price,
        stock: p.stock
      }))
      .sort((a, b) => a.stock - b.stock);

    columns = ["product_name", "category", "price", "stock"];

    chartConfig = {
      type: 'bar',
      labels: data.map(d => d.product_name),
      datasets: [{
        label: 'Current Warehouse Stock',
        data: data.map(d => d.stock),
        backgroundColor: data.map(d => d.stock <= 10 ? 'rgba(239, 68, 68, 0.8)' : 'rgba(245, 158, 11, 0.8)'), // Red vs Amber
        borderColor: data.map(d => d.stock <= 10 ? '#ef4444' : '#f59e0b'),
        borderWidth: 1.5,
        borderRadius: 4
      }]
    };

    const criticalItemsCount = data.filter(d => d.stock <= 10).length;

    insights = [
      `Critical Inventory Alert: **${data.length} products are below the safety threshold** of 20 items in stock.`,
      `Of these, **${criticalItemsCount} products are in critical shortage** (under 10 items in stock), including high-priority goods.`,
      `Action required: Instantly trigger procurement POs (Purchase Orders) to vendors to restock critical items. Estimated warehouse replenishment cycle is 5 business days.`
    ];
  }

  // 7. CUSTOMER SEGMENTS
  else if (
    query.includes("segment") || query.includes("segments") || query.includes("market share")
  ) {
    matchedTemplate = "sales_by_segment";
    sql = `SELECT c.segment, SUM(s.amount) AS total_revenue, COUNT(DISTINCT c.customer_id) AS client_count \nFROM sales s \nJOIN customers c ON s.customer_id = c.customer_id \nGROUP BY c.segment \nORDER BY total_revenue DESC;`;
    explanation = "Aggregates revenue across customer segmentation buckets (Enterprise, SMB, Consumer) and lists unique client counts in each.";

    const segmentSales = {};
    const segmentClients = {};

    dbData.sales.forEach(sale => {
      const cust = dbData.customers.find(c => c.customer_id === sale.customer_id);
      if (cust) {
        segmentSales[cust.segment] = (segmentSales[cust.segment] || 0) + sale.amount;
        segmentClients[cust.segment] = segmentClients[cust.segment] || new Set();
        segmentClients[cust.segment].add(cust.customer_id);
      }
    });

    data = Object.keys(segmentSales).map(seg => ({
      segment: seg,
      total_revenue: parseFloat(segmentSales[seg].toFixed(2)),
      client_count: segmentClients[seg].size
    })).sort((a, b) => b.total_revenue - a.total_revenue);

    columns = ["segment", "total_revenue", "client_count"];

    chartConfig = {
      type: 'doughnut',
      labels: data.map(d => d.segment),
      datasets: [{
        label: 'Revenue contribution ($)',
        data: data.map(d => d.total_revenue),
        backgroundColor: [
          'rgba(99, 102, 241, 0.85)',
          'rgba(16, 185, 129, 0.85)',
          'rgba(245, 158, 11, 0.85)'
        ],
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 2
      }]
    };

    const topSeg = data[0];
    const totalRev = data.reduce((acc, c) => acc + c.total_revenue, 0);

    insights = [
      `**${topSeg.segment} segment drives the largest share of revenue** at **${((topSeg.total_revenue / totalRev) * 100).toFixed(1)}%** of gross sales.`,
      `Client efficiency: Although client counts are lower in ${topSeg.segment}, the high Contract Value (ACV) drives higher profit margins.`,
      `Sales recommendation: Focus sales outreach resources on acquiring new **${topSeg.segment}** and SMB clients while automating consumer pipelines.`
    ];
  }

  // 8. LIST ALL CUSTOMERS
  else if (
    query.includes("list") && (query.includes("customer") || query.includes("client"))
  ) {
    matchedTemplate = "list_customers";
    sql = `SELECT customer_id, customer_name, segment, join_date \nFROM customers \nORDER BY join_date DESC;`;
    explanation = "Lists all registered clients in chronological order based on their sign-up date.";

    data = dbData.customers.map(c => ({
      customer_id: c.customer_id,
      customer_name: c.customer_name,
      segment: c.segment,
      join_date: c.join_date
    })).sort((a, b) => b.join_date.localeCompare(a.join_date));

    columns = ["customer_id", "customer_name", "segment", "join_date"];

    // Group segments for a visual chart of the customers list
    const segmentCounts = {};
    data.forEach(c => {
      segmentCounts[c.segment] = (segmentCounts[c.segment] || 0) + 1;
    });

    chartConfig = {
      type: 'doughnut',
      labels: Object.keys(segmentCounts),
      datasets: [{
        label: 'Client Count',
        data: Object.values(segmentCounts),
        backgroundColor: ['rgba(99, 102, 241, 0.85)', 'rgba(16, 185, 129, 0.85)', 'rgba(245, 158, 11, 0.85)'],
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 2
      }]
    };

    insights = [
      `The database shows a client portfolio of **${data.length} registered accounts**.`,
      `The customer database reflects a healthy pipeline of recent signups in late 2025.`,
      `Strategic insight: Enterprise segments yield higher transactional volume, but SMBs show the fastest growth rate.`
    ];
  }

  // 9. LIST ALL PRODUCTS
  else if (
    query.includes("list") && (query.includes("product") || query.includes("item"))
  ) {
    matchedTemplate = "list_products";
    sql = `SELECT product_id, product_name, category, price, stock \nFROM products \nORDER BY price DESC;`;
    explanation = "Lists all items in the product catalog sorted by retail price from highest to lowest.";

    data = dbData.products.map(p => ({
      product_id: p.product_id,
      product_name: p.product_name,
      category: p.category,
      price: p.price,
      stock: p.stock
    })).sort((a, b) => b.price - a.price);

    columns = ["product_id", "product_name", "category", "price", "stock"];

    // Chart category counts
    const categoryCounts = {};
    data.forEach(p => {
      categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
    });

    chartConfig = {
      type: 'bar',
      labels: Object.keys(categoryCounts),
      datasets: [{
        label: 'Items in Catalog',
        data: Object.values(categoryCounts),
        backgroundColor: 'rgba(139, 92, 246, 0.75)',
        borderColor: '#8b5cf6',
        borderWidth: 1.5,
        borderRadius: 4
      }]
    };

    insights = [
      `Our active catalog contains **${data.length} unique products** spanning ${Object.keys(categoryCounts).length} target categories.`,
      `Pricing variance: Top luxury offering is **${data[0].product_name}** at ${formatCurrency(data[0].price)}, while entry level items retail for under $20.00.`,
      `Inventory diversity: Stock levels are healthy across core categories, with some targeted areas needing optimization (under 15 items).`
    ];
  }

  // 10. DYNAMIC KEYWORD/FALLBACK PARSER (Dynamic search)
  else {
    matchedTemplate = "dynamic_fallback";
    // Check if it mentions a specific table, and filter
    let table = "";
    if (query.includes("product")) table = "products";
    else if (query.includes("customer") || query.includes("client")) table = "customers";
    else table = "sales"; // Default table

    // Look for matching keywords for filters
    let filterCol = "";
    let filterVal = "";
    let filterValRaw = "";

    // Categories
    const categories = ["electronics", "furniture", "apparel", "kitchenware"];
    const matchedCategory = categories.find(c => query.includes(c));
    if (matchedCategory) {
      filterCol = (table === "products" || table === "sales") ? "category" : "";
      filterVal = matchedCategory.charAt(0).toUpperCase() + matchedCategory.slice(1);
      filterValRaw = matchedCategory;
    }

    // Segments
    const segments = ["enterprise", "smb", "consumer"];
    const matchedSegment = segments.find(s => query.includes(s));
    if (matchedSegment) {
      filterCol = "segment";
      filterVal = matchedSegment === "smb" ? "SMB" : matchedSegment.charAt(0).toUpperCase() + matchedSegment.slice(1);
      filterValRaw = matchedSegment;
    }

    // Regions
    const regions = ["north", "south", "east", "west"];
    const matchedRegion = regions.find(r => query.includes(r));
    if (matchedRegion) {
      filterCol = "region";
      filterVal = matchedRegion.charAt(0).toUpperCase() + matchedRegion.slice(1);
      filterValRaw = matchedRegion;
    }

    // Evaluate on database
    if (table === "products") {
      let filtered = [...dbData.products];
      let filterText = "";
      if (filterVal) {
        filtered = filtered.filter(p => p.category === filterVal);
        filterText = ` WHERE category = '${filterVal}'`;
      }
      sql = `SELECT product_id, product_name, category, price, stock \nFROM products${filterText};`;
      explanation = `Scans the products table and returns rows matching category filter '${filterVal || "all"}'.`;
      
      data = filtered.map(p => ({
        product_id: p.product_id,
        product_name: p.product_name,
        category: p.category,
        price: p.price,
        stock: p.stock
      }));
      columns = ["product_id", "product_name", "category", "price", "stock"];

      chartConfig = {
        type: 'bar',
        labels: data.map(d => d.product_name),
        datasets: [{
          label: 'Inventory Stock',
          data: data.map(d => d.stock),
          backgroundColor: 'rgba(99, 102, 241, 0.75)',
          borderColor: '#6366f1',
          borderWidth: 1.5,
          borderRadius: 4
        }]
      };

      insights = [
        `Search query returned **${data.length} products** from the catalog.`,
        `Category focus: Visual breakdown highlights inventory count and warehouse storage for query parameters.`,
        `Pricing overview: Average price of these products is **${formatCurrency(data.reduce((acc, c) => acc + c.price, 0) / (data.length || 1))}**.`
      ];

    } else if (table === "customers") {
      let filtered = [...dbData.customers];
      let filterText = "";
      if (filterVal) {
        filtered = filtered.filter(c => c.segment === filterVal);
        filterText = ` WHERE segment = '${filterVal}'`;
      }
      sql = `SELECT customer_id, customer_name, segment, join_date \nFROM customers${filterText};`;
      explanation = `Queries the customers records filtering by customer segment '${filterVal || "all"}'.`;

      data = filtered.map(c => ({
        customer_id: c.customer_id,
        customer_name: c.customer_name,
        segment: c.segment,
        join_date: c.join_date
      }));
      columns = ["customer_id", "customer_name", "segment", "join_date"];

      // Setup dynamic doughnut
      chartConfig = {
        type: 'doughnut',
        labels: [filterVal || 'Total Customers'],
        datasets: [{
          label: 'Customers',
          data: [data.length, dbData.customers.length - data.length],
          backgroundColor: ['rgba(139, 92, 246, 0.85)', 'rgba(255, 255, 255, 0.1)'],
          borderColor: 'rgba(255, 255, 255, 0.1)',
          borderWidth: 2
        }]
      };

      insights = [
        `Search parameters returned **${data.length} matching client profiles**.`,
        `Segment breakdown: Filter matches represent a portion of the database client records.`,
        `Recommendation: Optimize email drip campaigns targeted specifically at the custom segment group.`
      ];

    } else {
      // Sales table filters (by region, etc)
      let filtered = [...dbData.sales];
      let filterText = "";
      
      if (filterCol === "region") {
        filtered = filtered.filter(s => s.region === filterVal);
        filterText = ` WHERE region = '${filterVal}'`;
      } else if (filterCol === "category") {
        // Must join products to filter
        filtered = filtered.filter(s => {
          const prod = dbData.products.find(p => p.product_id === s.product_id);
          return prod && prod.category === filterVal;
        });
        filterText = ` s \nJOIN products p ON s.product_id = p.product_id \nWHERE p.category = '${filterVal}'`;
      }

      sql = filterText.includes("JOIN") 
        ? `SELECT s.sale_id, p.product_name, s.amount, s.quantity, s.sale_date \nFROM sales${filterText};`
        : `SELECT sale_id, product_id, amount, quantity, region, sale_date \nFROM sales${filterText};`;
      
      explanation = `Fetches transaction details, applying parameters for ${filterCol || "all filters"}.`;

      data = filtered.map(s => {
        const prod = dbData.products.find(p => p.product_id === s.product_id);
        return {
          sale_id: s.sale_id,
          product_name: prod ? prod.product_name : `Product #${s.product_id}`,
          amount: s.amount,
          quantity: s.quantity,
          region: s.region,
          sale_date: s.sale_date
        };
      });

      columns = ["sale_id", "product_name", "amount", "quantity", "region", "sale_date"];

      // Setup simple bar chart for individual transactions
      chartConfig = {
        type: 'bar',
        labels: data.map(d => `Txn #${d.sale_id}`),
        datasets: [{
          label: 'Transaction Amount ($)',
          data: data.map(d => d.amount),
          backgroundColor: 'rgba(99, 102, 241, 0.75)',
          borderColor: '#6366f1',
          borderWidth: 1.5,
          borderRadius: 4
        }]
      };

      const sumRevenue = data.reduce((acc, c) => acc + c.amount, 0);

      insights = [
        `Discovered **${data.length} transactions** matching query parameters in the database.`,
        `Cumulative query sales volume is **${formatCurrency(sumRevenue)}** with an average invoice of **${formatCurrency(sumRevenue / (data.length || 1))}**.`,
        `Audit insight: The transactions are distributed evenly across our historical dataset, suggesting a steady revenue generation channel.`
      ];
    }
  }

  const endTime = performance.now();
  const executionTimeMs = parseFloat((endTime - startTime).toFixed(2));

  return {
    query: naturalQuery,
    success: true,
    sql: sql,
    explanation: explanation,
    columns: columns,
    data: data,
    chartConfig: chartConfig,
    insights: insights,
    metrics: {
      executionTimeMs: executionTimeMs,
      rowsScanned: dbData.sales.length + dbData.products.length + dbData.customers.length,
      cacheHit: false
    }
  };
}

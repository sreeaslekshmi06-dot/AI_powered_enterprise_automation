// Mock Relational Database and Schema Definition for natural language queries

export const dbSchema = {
  products: {
    description: "Contains catalog information about products sold, categories, pricing, and current inventory level.",
    columns: [
      { name: "product_id", type: "INTEGER", key: "PRIMARY KEY", description: "Unique identifier for each product" },
      { name: "product_name", type: "VARCHAR", key: "", description: "Name of the product" },
      { name: "category", type: "VARCHAR", key: "", description: "Product grouping (e.g., Electronics, Apparel, Furniture)" },
      { name: "price", type: "DECIMAL", key: "", description: "Unit price of the product" },
      { name: "stock", type: "INTEGER", key: "", description: "Current units available in warehouse" }
    ]
  },
  customers: {
    description: "Stores client profile data, market segments, and registration dates.",
    columns: [
      { name: "customer_id", type: "INTEGER", key: "PRIMARY KEY", description: "Unique identifier for each customer" },
      { name: "customer_name", type: "VARCHAR", key: "", description: "Full name of the customer or business" },
      { name: "segment", type: "VARCHAR", key: "", description: "Market segmentation (Enterprise, SMB, Consumer)" },
      { name: "join_date", type: "DATE", key: "", description: "Date the customer registered with the company" }
    ]
  },
  sales: {
    description: "Records transaction histories, link tables, total transaction amounts, quantities, and geographic regions.",
    columns: [
      { name: "sale_id", type: "INTEGER", key: "PRIMARY KEY", description: "Unique identifier for each sale transaction" },
      { name: "product_id", type: "INTEGER", key: "FOREIGN KEY REFERENCES products(product_id)", description: "Identifier of the product sold" },
      { name: "customer_id", type: "INTEGER", key: "FOREIGN KEY REFERENCES customers(customer_id)", description: "Identifier of the buyer" },
      { name: "amount", type: "DECIMAL", key: "", description: "Total revenue generated from the sale" },
      { name: "quantity", type: "INTEGER", key: "", description: "Number of units sold in the transaction" },
      { name: "region", type: "VARCHAR", key: "", description: "Sales region (North, South, East, West)" },
      { name: "sale_date", type: "DATE", key: "", description: "Date when the transaction occurred" }
    ]
  }
};

export const dbData = {
  products: [
    { product_id: 101, product_name: "Pro Laptop 15", category: "Electronics", price: 1299.99, stock: 45 },
    { product_id: 102, product_name: "Ultra Tablet 10", category: "Electronics", price: 599.99, stock: 12 },
    { product_id: 103, product_name: "Smart Watch S4", category: "Electronics", price: 249.99, stock: 85 },
    { product_id: 104, product_name: "Noise Cancel Headphones", category: "Electronics", price: 199.99, stock: 8 },
    { product_id: 105, product_name: "Ergonomic Desk Chair", category: "Furniture", price: 349.99, stock: 18 },
    { product_id: 106, product_name: "Standing Desk Lite", category: "Furniture", price: 499.99, stock: 22 },
    { product_id: 107, product_name: "LED Desk Lamp", category: "Furniture", price: 49.99, stock: 120 },
    { product_id: 108, product_name: "Running Shoes Runner+", category: "Apparel", price: 120.00, stock: 65 },
    { product_id: 109, product_name: "Waterproof Rain Jacket", category: "Apparel", price: 85.00, stock: 14 },
    { product_id: 110, product_name: "Classic Leather Belt", category: "Apparel", price: 45.00, stock: 95 },
    { product_id: 111, product_name: "Bamboo Fiber Coffee Mug", category: "Kitchenware", price: 18.50, stock: 240 },
    { product_id: 112, product_name: "Cast Iron Skillet", category: "Kitchenware", price: 65.00, stock: 35 }
  ],
  customers: [
    { customer_id: 1, customer_name: "Apex Global Solutions", segment: "Enterprise", join_date: "2024-01-15" },
    { customer_id: 2, customer_name: "Starlight Digital", segment: "SMB", join_date: "2024-04-20" },
    { customer_id: 3, customer_name: "Sarah Jenkins", segment: "Consumer", join_date: "2024-06-11" },
    { customer_id: 4, customer_name: "Beacon Enterprises", segment: "Enterprise", join_date: "2024-09-02" },
    { customer_id: 5, customer_name: "David Miller", segment: "Consumer", join_date: "2024-11-30" },
    { customer_id: 6, customer_name: "Swift Retail Group", segment: "SMB", join_date: "2025-01-08" },
    { customer_id: 7, customer_name: "Emma Watson", segment: "Consumer", join_date: "2025-02-14" },
    { customer_id: 8, customer_name: "Nexus Tech Partners", segment: "Enterprise", join_date: "2025-03-22" },
    { customer_id: 9, customer_name: "Greenwood Logistics", segment: "SMB", join_date: "2025-05-19" },
    { customer_id: 10, customer_name: "Liam O'Connor", segment: "Consumer", join_date: "2025-07-04" }
  ],
  sales: [
    // 2025 Transactions
    { sale_id: 1001, product_id: 101, customer_id: 1, amount: 2599.98, quantity: 2, region: "North", sale_date: "2025-01-18" },
    { sale_id: 1002, product_id: 105, customer_id: 2, amount: 349.99, quantity: 1, region: "West", sale_date: "2025-01-22" },
    { sale_id: 1003, product_id: 108, customer_id: 3, amount: 240.00, quantity: 2, region: "East", sale_date: "2025-02-05" },
    { sale_id: 1004, product_id: 102, customer_id: 4, amount: 2999.95, quantity: 5, region: "South", sale_date: "2025-02-14" },
    { sale_id: 1005, product_id: 111, customer_id: 5, amount: 74.00, quantity: 4, region: "North", sale_date: "2025-03-01" },
    { sale_id: 1006, product_id: 103, customer_id: 6, amount: 499.98, quantity: 2, region: "East", sale_date: "2025-03-15" },
    { sale_id: 1007, product_id: 106, customer_id: 1, amount: 1499.97, quantity: 3, region: "North", sale_date: "2025-04-02" },
    { sale_id: 1008, product_id: 109, customer_id: 7, amount: 85.00, quantity: 1, region: "South", sale_date: "2025-04-18" },
    { sale_id: 1009, product_id: 101, customer_id: 8, amount: 6499.95, quantity: 5, region: "West", sale_date: "2025-05-10" },
    { sale_id: 1010, product_id: 112, customer_id: 9, amount: 130.00, quantity: 2, region: "East", sale_date: "2025-05-27" },
    { sale_id: 1011, product_id: 104, customer_id: 3, amount: 399.98, quantity: 2, region: "North", sale_date: "2025-06-12" },
    { sale_id: 1012, product_id: 107, customer_id: 10, amount: 149.97, quantity: 3, region: "West", sale_date: "2025-07-08" },
    { sale_id: 1013, product_id: 105, customer_id: 4, amount: 1749.95, quantity: 5, region: "South", sale_date: "2025-07-21" },
    { sale_id: 1014, product_id: 108, customer_id: 6, amount: 360.00, quantity: 3, region: "East", sale_date: "2025-08-04" },
    { sale_id: 1015, product_id: 103, customer_id: 1, amount: 999.96, quantity: 4, region: "North", sale_date: "2025-08-30" },
    { sale_id: 1016, product_id: 102, customer_id: 8, amount: 1199.98, quantity: 2, region: "West", sale_date: "2025-09-12" },
    { sale_id: 1017, product_id: 110, customer_id: 5, amount: 45.00, quantity: 1, region: "South", sale_date: "2025-10-05" },
    { sale_id: 1018, product_id: 106, customer_id: 9, amount: 999.98, quantity: 2, region: "East", sale_date: "2025-10-23" },
    { sale_id: 1019, product_id: 101, customer_id: 2, amount: 1299.99, quantity: 1, region: "West", sale_date: "2025-11-14" },
    { sale_id: 1020, product_id: 112, customer_id: 7, amount: 65.00, quantity: 1, region: "South", sale_date: "2025-12-02" },
    { sale_id: 1021, product_id: 104, customer_id: 1, amount: 999.95, quantity: 5, region: "North", sale_date: "2025-12-19" },
    
    // 2026 Transactions
    { sale_id: 1022, product_id: 101, customer_id: 4, amount: 3899.97, quantity: 3, region: "South", sale_date: "2026-01-07" },
    { sale_id: 1023, product_id: 103, customer_id: 2, amount: 249.99, quantity: 1, region: "West", sale_date: "2026-01-15" },
    { sale_id: 1024, product_id: 108, customer_id: 10, amount: 240.00, quantity: 2, region: "North", sale_date: "2026-02-11" },
    { sale_id: 1025, product_id: 105, customer_id: 8, amount: 1049.97, quantity: 3, region: "West", sale_date: "2026-02-28" },
    { sale_id: 1026, product_id: 107, customer_id: 3, amount: 99.98, quantity: 2, region: "East", sale_date: "2026-03-05" },
    { sale_id: 1027, product_id: 102, customer_id: 1, amount: 1799.97, quantity: 3, region: "North", sale_date: "2026-03-24" },
    { sale_id: 1028, product_id: 111, customer_id: 6, amount: 185.00, quantity: 10, region: "East", sale_date: "2026-04-12" },
    { sale_id: 1029, product_id: 109, customer_id: 9, amount: 255.00, quantity: 3, region: "West", sale_date: "2026-04-29" },
    { sale_id: 1030, product_id: 101, customer_id: 8, amount: 5199.96, quantity: 4, region: "West", sale_date: "2026-05-14" },
    { sale_id: 1031, product_id: 103, customer_id: 5, amount: 499.98, quantity: 2, region: "South", sale_date: "2026-05-22" },
    { sale_id: 1032, product_id: 106, customer_id: 4, amount: 1999.96, quantity: 4, region: "South", sale_date: "2026-06-03" },
    { sale_id: 1033, product_id: 110, customer_id: 7, amount: 135.00, quantity: 3, region: "East", sale_date: "2026-06-18" },
    { sale_id: 1034, product_id: 104, customer_id: 2, amount: 599.97, quantity: 3, region: "North", sale_date: "2026-07-02" },
    { sale_id: 1035, product_id: 112, customer_id: 1, amount: 325.00, quantity: 5, region: "North", sale_date: "2026-07-20" }
  ]
};

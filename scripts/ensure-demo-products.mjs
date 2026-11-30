import 'dotenv/config';
import mysql from 'mysql2/promise';

const markers = {
  cosmetics: 'koreamall24-demo-cosmetics-v1',
  ramen: 'koreamall24-demo-ramen-v1',
};

const categories = [
  { name: '화장품', nameJa: '化粧品', slug: 'cosmetics', icon: 'Sparkles', sortOrder: 4 },
  { name: '라면/식품', nameJa: 'ラーメン・食品', slug: 'ramen-food', icon: 'Utensils', sortOrder: 5 },
];

const products = [
  {
    marker: markers.cosmetics,
    categorySlug: 'cosmetics',
    name: 'KOREAMALL24 샘플 비타민C 브라이트닝 크림 50g',
    nameJa: 'KOREAMALL24 サンプル ビタミンC ブライトニングクリーム 50g',
    description: '테스트용 샘플 화장품입니다. 실제 판매 전 상품 상세·장바구니 흐름을 확인할 수 있습니다.',
    descriptionJa: 'テスト用のサンプル化粧品です。販売前に商品詳細・カートの流れを確認できます。',
    price: 1980,
    originalPrice: 2480,
    imageUrl: '/images/sample-products/cosmetics.svg',
    brand: 'KOREAMALL24 Sample',
    brandJa: 'KOREAMALL24 サンプル',
    volume: '50g',
    usageMethod: '적당량을 덜어 피부에 펴 발라 주세요.',
    usageMethodJa: '適量を肌になじませてください。',
    searchTags: markers.cosmetics + ',화장품,cosmetics,ビタミンC,スキンケア',
    sortOrder: -1000,
  },
  {
    marker: markers.ramen,
    categorySlug: 'ramen-food',
    name: 'KOREAMALL24 샘플 매운 라면 5봉',
    nameJa: 'KOREAMALL24 サンプル 辛口ラーメン 5袋',
    description: '테스트용 샘플 라면입니다. 실제 판매 전 상품 상세·장바구니 흐름을 확인할 수 있습니다.',
    descriptionJa: 'テスト用のサンプルラーメンです。販売前に商品詳細・カートの流れを確認できます。',
    price: 1280,
    originalPrice: 1580,
    imageUrl: '/images/sample-products/ramen.svg',
    brand: 'KOREAMALL24 Sample',
    brandJa: 'KOREAMALL24 サンプル',
    volume: '5袋',
    usageMethod: '끓는 물에 면과 스프를 넣고 4분간 조리하세요.',
    usageMethodJa: '沸騰したお湯に麺とスープを入れ、4分間調理してください。',
    searchTags: markers.ramen + ',라면,ramen,食品,ラーメン',
    sortOrder: -999,
  },
];

const db = await mysql.createConnection(process.env.DATABASE_URL);
try {
  const categoryIds = {};
  for (const category of categories) {
    const [existing] = await db.execute('SELECT id FROM categories WHERE slug = ? LIMIT 1', [category.slug]);
    if (existing.length) {
      categoryIds[category.slug] = existing[0].id;
      await db.execute('UPDATE categories SET name = ?, nameJa = ?, icon = ?, sortOrder = ? WHERE id = ?', [category.name, category.nameJa, category.icon, category.sortOrder, existing[0].id]);
    } else {
      const [result] = await db.execute('INSERT INTO categories (name, nameJa, slug, icon, sortOrder) VALUES (?, ?, ?, ?, ?)', [category.name, category.nameJa, category.slug, category.icon, category.sortOrder]);
      categoryIds[category.slug] = result.insertId;
    }
  }

  const inserted = [];
  for (const product of products) {
    const [existing] = await db.execute('SELECT id FROM products WHERE searchTags LIKE ? LIMIT 1', [`%${product.marker}%`]);
    if (existing.length) {
      await db.execute(`UPDATE products SET categoryId=?, name=?, nameJa=?, description=?, descriptionJa=?, price=?, originalPrice=?, imageUrl=?, stock=?, trackInventory=?, isNew=?, isRecommended=?, isVisible=?, volume=?, brand=?, brandJa=?, shippingFrom=?, deliveryDays=?, usageMethod=?, usageMethodJa=?, searchTags=?, sortOrder=? WHERE id=?`, [
        categoryIds[product.categorySlug], product.name, product.nameJa, product.description, product.descriptionJa, product.price, product.originalPrice, product.imageUrl, 100, false, true, true, true, product.volume, product.brand, product.brandJa, '日本', '7-14', product.usageMethod, product.usageMethodJa, product.searchTags, product.sortOrder, existing[0].id,
      ]);
      inserted.push({ id: existing[0].id, action: 'updated', marker: product.marker });
    } else {
      const [result] = await db.execute(`INSERT INTO products (categoryId, name, nameJa, description, descriptionJa, price, originalPrice, imageUrl, stock, volume, brand, brandJa, shippingFrom, deliveryDays, usageMethod, usageMethodJa, isRecommended, isNew, isVisible, searchTags, sortOrder) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
        categoryIds[product.categorySlug], product.name, product.nameJa, product.description, product.descriptionJa,
        product.price, product.originalPrice, product.imageUrl, 100, product.volume, product.brand, product.brandJa,
        '日本', '7-14', product.usageMethod, product.usageMethodJa, true, true, true, product.searchTags, product.sortOrder,
      ]);
      inserted.push({ id: result.insertId, action: 'inserted', marker: product.marker });
    }
  }
  console.log(JSON.stringify({ categoryIds, products: inserted }, null, 2));
} finally {
  await db.end();
}

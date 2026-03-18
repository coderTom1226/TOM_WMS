export interface SKU {
  id?: string;
  skuCode: string;
  name: string;
  color: string;
  category: 'Men' | 'Women' | 'Unisex';
  size: string;
  price: number;
  currentStock: number;
  updatedAt: string;
}

export interface Transaction {
  id?: string;
  skuId: string;
  type: 'IN' | 'OUT';
  quantity: number;
  timestamp: string;
  userId: string;
}

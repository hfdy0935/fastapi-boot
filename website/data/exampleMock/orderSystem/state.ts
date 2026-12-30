import type { MockLang } from '../types';

type OrderUser = { id: number; name: string; phone: string };
type OrderDish = { id: number; name: string; price: number; stock: number };
type OrderItem = {
  id: number;
  user_id: number;
  dish_id: number;
  quantity: number;
  status: 'created' | 'cancelled';
};

export type OrderMockState = {
  users: OrderUser[];
  dishes: OrderDish[];
  orders: OrderItem[];
  nextUserId: number;
  nextDishId: number;
  nextOrderId: number;
};

export function createInitialOrderMockState(lang: MockLang = 'zh'): OrderMockState {
  const en = lang === 'en';
  return {
    users: [{ id: 1, name: en ? 'Zhang San' : '张三', phone: '13800000000' }],
    dishes: [
      { id: 1, name: en ? 'Kung Pao Chicken' : '宫保鸡丁', price: 28, stock: 10 },
      { id: 2, name: en ? 'Fish-flavored Pork' : '鱼香肉丝', price: 26, stock: 8 },
    ],
    orders: [],
    nextUserId: 2,
    nextDishId: 3,
    nextOrderId: 1,
  };
}

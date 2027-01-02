import type { MockState } from '../types';
import { createItemsState } from './dependency';

/** 示例项目启动时的初始数据：四本 Bean 注入的名著，用户表为空 */
export function createInitialMockState(): MockState {
  return {
    books: [
      { name: '三国演义', author: '罗贯中', price: 100, id: 1 },
      { name: '水浒传', author: '施耐庵', price: 110, id: 2 },
      { name: '红楼梦', author: '曹雪芹', price: 120, id: 3 },
      { name: '西游记', author: '吴承恩', price: 130, id: 4 },
    ],
    nextBookId: 5,
    users: [],
    nextUserId: 1,
    items: createItemsState(),
  };
}

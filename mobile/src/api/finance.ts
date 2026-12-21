import { apiRequest } from './client';

export interface Account {
  _id: string;
  name: string;
  currency: string;
  balance: number;
}

export interface Category {
  _id: string;
  name: string;
  type: 'income' | 'expense';
  icon?: string;
}

export interface Transaction {
  _id: string;
  type: 'income' | 'expense';
  amount: number;
  date: string;
  note?: string;
  accountId: string | { _id: string; name: string; currency: string };
  categoryId: string | { _id: string; name: string; type: string };
}

export interface Budget {
  _id?: string;
  limit: number;
  month?: string;
}

export const fetchAccounts = (token: string) =>
  apiRequest<Account[]>('/accounts', { token });

export const createAccount = (token: string, body: { name: string; currency?: string; balance?: number }) =>
  apiRequest<Account>('/accounts', { method: 'POST', body, token });

export const fetchCategories = (token: string) =>
  apiRequest<Category[]>('/categories', { token });

export const createCategory = (token: string, body: { name: string; type: 'income' | 'expense' }) =>
  apiRequest<Category>('/categories', { method: 'POST', body, token });

export const fetchTransactions = (token: string) =>
  apiRequest<Transaction[]>('/transactions', { token });

export const createTransaction = (
  token: string,
  body: { accountId: string; categoryId: string; type: 'income' | 'expense'; amount: number; note?: string; date?: string }
) => apiRequest<Transaction>('/transactions', { method: 'POST', body, token });

export const deleteTransaction = (token: string, id: string) =>
  apiRequest<{ message: string }>(`/transactions/${id}`, { method: 'DELETE', token });

export const getBudget = (token: string, categoryId: string) =>
  apiRequest<Budget>(`/categories/${categoryId}/budget`, { token });

export const setBudget = (token: string, categoryId: string, limit: number) =>
  apiRequest<Budget>(`/categories/${categoryId}/budget`, { method: 'PUT', body: { limit }, token });

export const setPin = (token: string, pin: string) =>
  apiRequest<{ message: string }>('/user/pin', { method: 'POST', body: { pin }, token });

export const verifyPin = (token: string, pin: string) =>
  apiRequest<{ valid: boolean }>('/user/verify-pin', { method: 'POST', body: { pin }, token });

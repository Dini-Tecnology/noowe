/** QA 29/11 (CPF): máscara enquanto digita e CPF salvo com aceite já marcado na nota. */
import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { maskTaxDocumentTyping } from '../services/tax-document';
import { ReceiptDocumentField, RECEIPT_DOCUMENT_OFF } from '../components/payment/ReceiptDocumentField';

jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('../services/bill-shares', () => ({ billShares: { myTaxDocument: jest.fn().mockResolvedValue('52998224725') } }));

test.each([
  ['529', '529'], ['5299822', '529.982.2'], ['52998224725', '529.982.247-25'],
  ['112223330001', '11.222.333/0001'], ['11222333000181', '11.222.333/0001-81'], ['529.982.247-25x', '529.982.247-25'],
])('máscara enquanto digita: %s → %s', (typed, shown) => {
  expect(maskTaxDocumentTyping(typed)).toBe(shown);
});

test('CPF salvo com aceite já vem marcado e preenchido', async () => {
  const onChange = jest.fn();
  render(<ReceiptDocumentField value={RECEIPT_DOCUMENT_OFF} onChange={onChange} />);
  await waitFor(() => expect(onChange).toHaveBeenCalledWith({ enabled: true, document: '529.982.247-25', save: false }));
});

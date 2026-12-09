/** QA 29/11 (CPF): máscara enquanto digita e CPF salvo com aceite já marcado na nota. */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { maskTaxDocumentTyping } from '../services/tax-document';
import { ReceiptDocumentField, RECEIPT_DOCUMENT_OFF } from '../components/payment/ReceiptDocumentField';

jest.mock('@okinawa/shared/contexts/ThemeContext', () => ({ useColors: () => new Proxy({}, { get: () => '#333333' }) }));
jest.mock('../services/bill-shares', () => ({ billShares: { myTaxDocument: jest.fn().mockResolvedValue('52998224725') } }));
jest.mock('../services/customer-backend', () => ({ __esModule: true, default: {} }));
jest.mock('@okinawa/shared/components/ScreenContainer', () => ({ ScreenContainer: ({ children }: any) => children }));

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

test('CPF do pagador e CPF do titular do cartão ganham máscara ao digitar', () => {
  const fs = require('fs');
  const path = require('path');
  const read = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8') as string;
  expect(read('components/payment/PaymentSheet.tsx')).toContain('payerDocument.onChange(maskTaxDocumentTyping(text))');
  expect(read('screens/payment/AddCardScreen.tsx')).toContain("set('cpf')(maskTaxDocumentTyping(");
});

test('F19: Privacidade lista o CPF salvo, mascarado', async () => {
  const { QueryClient, QueryClientProvider } = require('@tanstack/react-query');
  const PrivacyScreen = require('../screens/production/PrivacyScreen').default;
  const view = render(
    <QueryClientProvider client={new QueryClient()}><PrivacyScreen navigation={{ goBack: jest.fn() }} /></QueryClientProvider>,
  );
  expect(await view.findByTestId('saved-tax-document')).toBeTruthy();
  expect(view.queryByText('529.982.247-25')).toBeNull();
  // Links do Release: antes dependiam de variável de ambiente ausente no build e ficavam desligados.
  const { Linking } = require('react-native');
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  fireEvent.press(view.getByText('Política de privacidade'));
  fireEvent.press(view.getByText('Termos de uso'));
  expect(open.mock.calls.map((c) => c[0])).toEqual(['https://noowebr.com/privacy', 'https://noowebr.com/terms']);
});

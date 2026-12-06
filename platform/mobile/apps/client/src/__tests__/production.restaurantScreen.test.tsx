import React from 'react';
import { Alert, Dimensions } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { CommonActions } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@okinawa/shared/contexts/ThemeContext';
import type { RestaurantCapabilityContract, ServiceModel } from '@okinawa/shared/config/capabilities';
import { VisitSessionProvider } from '../contexts/VisitSessionContext';
import { ServiceTypeProvider } from '../contexts/ServiceTypeContext';
import { amenityChipLimitForWidth, hasNoFreeTable, restaurantAmenityChips } from '../screens/production/casual-dining-ui';
import RestaurantScreen from '../screens/production/RestaurantScreen';
import { journeyButtonWidth } from '../screens/production/RestaurantDetailView';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('../components/cart/FloatingCartBar', () => ({ FloatingCartBar: () => null }));

const mockGetRestaurant = jest.fn();
const mockListPromotions = jest.fn();
const mockGetCapabilities = jest.fn();
const mockGetLiveStatus = jest.fn();
const mockListFavorites = jest.fn();
const mockGetQuickStatus = jest.fn();
const mockListOrders = jest.fn();
const mockGetActiveVisit = jest.fn();
const mockGetMyBalance = jest.fn();

jest.mock('../services/customer-backend', () => ({
  __esModule: true,
  default: {
    getRestaurant: (...args: unknown[]) => mockGetRestaurant(...args),
    listPromotions: (...args: unknown[]) => mockListPromotions(...args),
    getRestaurantCapabilities: (...args: unknown[]) => mockGetCapabilities(...args),
    getRestaurantLiveStatus: (...args: unknown[]) => mockGetLiveStatus(...args),
    listFavorites: (...args: unknown[]) => mockListFavorites(...args),
    getQuickServiceStatus: (...args: unknown[]) => mockGetQuickStatus(...args),
    listOrders: (...args: unknown[]) => mockListOrders(...args),
    getActiveVisit: (...args: unknown[]) => mockGetActiveVisit(...args),
    getMyTableBalance: (...args: unknown[]) => mockGetMyBalance(...args),
    getMenu: jest.fn(),
    setFavorite: jest.fn(),
  },
}));

/** Nine amenities — more than any device shows inline, so the "…" chip appears. */
const AMENITIES = [
  'kids_friendly',
  'table_service',
  'optional_reservation',
  'high_chair',
  'pet_friendly',
  'outdoor_seating',
  'parking',
  'accessible',
  'wifi',
];

const AMENITY_LABELS = [
  'Kids Friendly',
  'Garçom na mesa',
  'Reserva opcional',
  'Cadeirão',
  'Pet Friendly',
  'Área ao ar livre',
  'Estacionamento',
  'Acessível',
  'Wi-Fi',
];

function buildRestaurant(serviceType: ServiceModel) {
  return {
    id: 'r1',
    name: 'Restaurante Teste',
    description: 'Cozinha contemporânea',
    address: 'Rua A, 100',
    city: 'São Paulo',
    state: 'SP',
    cuisineTypes: ['Contemporânea'],
    logoUrl: null,
    bannerUrl: null,
    photos: [],
    openingHours: {},
    rating: 4.6,
    totalReviews: 120,
    averagePriceCents: 5000,
    lat: null,
    lng: null,
    serviceConfig: { amenities: AMENITIES },
    customerExperience: null,
    serviceType,
  };
}

function buildContract(
  serviceModel: ServiceModel,
  capabilityOverrides: Partial<RestaurantCapabilityContract['capabilities']> = {},
): RestaurantCapabilityContract {
  return {
    serviceModel,
    capabilities: {
      reservations: true,
      virtualQueue: true,
      queueIsPrimaryEntry: false,
      tableSession: true,
      guestLink: false, userInvite: false,
      splitBill: false,
      splitModes: ['equal'],
      serviceFee: false,
      staffCalls: true,
      familyMode: false,
      parties: false,
      comboBuilder: false,
      prepaidRequired: false,
      orderAhead: false,
      pickupSlots: false,
      pickupCode: false,
      loyaltyMode: 'points',
      consumptionUnit: 'table_with_guests',
      orderTracking: 'table_order',
      ...capabilityOverrides,
    },
    policies: {
      serviceFeeBps: null,
      tipPresetsBps: [],
      queueCallToleranceMin: null,
      reservationNoShowMin: null,
      guestLinkTtlMin: null, userInviteTtlMin: null, userSearchMinChars: null, capacityRequestTtlMin: null,
      requireGuestAccount: false,
      enforceTableCapacity: false,
      capacityOverrideRoles: [],
      splitFixedRemainder: null,
      tipAllocation: null,
      comboDiscountBps: null,
      pickupCapacityPerSlot: null,
      pickupExpiryMin: null,
      stampsPerReward: null,
      noPickupPolicy: null, acceptMode: null, acceptTimeoutMin: null, ordersPaused: false,
      defaultPrepMin: null, closeOrdersBeforeMin: null, pixExpiryMin: null, distanceWarningKm: null,
      pickupLocation: null,
    },
  };
}

function renderScreen(params: { serviceModel?: ServiceModel; couponCode?: string } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const main = { name: 'Main', key: 'Main-1' };
  const navigation = {
    navigate: jest.fn(), goBack: jest.fn(), setParams: jest.fn(), dispatch: jest.fn(), getParent: () => undefined,
    getState: () => ({ routeNames: ['Main', 'Cart', 'Menu', 'Restaurant', 'FecharConta'], routes: [main, { name: 'Restaurant' }] }),
  };
  const route = { params: { restaurantId: 'r1', ...params } };
  const utils = render(
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}
    >
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultMode="light">
          <VisitSessionProvider>
            <ServiceTypeProvider>
              <RestaurantScreen navigation={navigation} route={route} />
            </ServiceTypeProvider>
          </VisitSessionProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  return { ...utils, navigation };
}

const SERVICE_MODELS: ServiceModel[] = ['fine_dining', 'casual_dining', 'quick_service'];

beforeEach(() => {
  mockListPromotions.mockResolvedValue([]);
  mockGetActiveVisit.mockResolvedValue(null);
  mockGetMyBalance.mockResolvedValue({ owedCents: 0, hasConsumption: false });
  mockGetLiveStatus.mockResolvedValue(null);
  mockListFavorites.mockResolvedValue([]);
  mockGetQuickStatus.mockResolvedValue({
    r1: {
      restaurantId: 'r1', state: 'open', acceptingOrders: true, isOpen: true, paused: false, closesAt: '22:00',
      acceptsUntilMinutes: 240, pickupLocation: 'Balcão 3', estimatedPrepMinutes: 12, ordersInQueue: 2,
    },
  });
  mockListOrders.mockResolvedValue({ data: [], nextCursor: null });
});

afterEach(() => jest.clearAllMocks());

describe('RestaurantScreen — one page for every service model', () => {
  it('shows a recoverable error and keeps the back action when capabilities fail', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('casual_dining'));
    mockGetCapabilities.mockRejectedValue(new Error('rpc unavailable'));

    const { findByText, getByLabelText, navigation } = renderScreen();

    expect(await findByText('Não foi possível carregar os dados.')).toBeTruthy();
    expect(await findByText('Tentar novamente')).toBeTruthy();

    fireEvent.press(getByLabelText('Voltar'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it.each(SERVICE_MODELS)('renders the same page layout for %s', async (serviceModel) => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant(serviceModel));
    mockGetCapabilities.mockResolvedValue(buildContract(serviceModel));

    const { findByText, queryByText } = renderScreen();

    // The shared page: identity block + Cardápio/Fotos/Avaliações/Como ir.
    expect(await findByText('Cardápio')).toBeTruthy();
    expect(queryByText('Avaliações')).toBeTruthy();
    expect(queryByText('Como ir')).toBeTruthy();

    // Preço médio cadastrado pelo restaurante, não "por pessoa".
    expect(queryByText('Preço médio R$\u00A050,00')).toBeTruthy();
    expect(queryByText(/pessoa/)).toBeNull();

    // The casual-dining-only CTAs and hint are gone.
    expect(queryByText('Entrar no Restaurante')).toBeNull();
    expect(queryByText('Reservar mesa')).toBeNull();
    expect(queryByText('Walk-in com fila inteligente ou reserve antecipado')).toBeNull();
  });

  it('mostra os cupons visíveis, e o código que veio do link (P3)', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('casual_dining'));
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockListPromotions.mockResolvedValue([{ id: 'p1', restaurantId: 'r1', code: 'DEZ', title: 'Dez', description: null, validUntil: '2026-12-31' }]);
    const { findByText, queryByTestId, getAllByText } = renderScreen({ couponCode: 'SEGREDO' });
    expect(await findByText('Dez · DEZ')).toBeTruthy();
    expect(await findByText('Cupom SEGREDO')).toBeTruthy();
    expect(getAllByText(/Use este código/).length).toBe(2);
    expect(mockListPromotions).toHaveBeenCalledWith('r1');
    expect(queryByTestId('restaurant-coupon-SEGREDO')).toBeNull();
  });

  it('o código do link que já está na lista aparece uma vez só', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('casual_dining'));
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockListPromotions.mockResolvedValue([{ id: 'p1', restaurantId: 'r1', code: 'DEZ', title: 'Dez', description: null, validUntil: '2026-12-31' }]);
    const { findByText, queryByTestId } = renderScreen({ couponCode: 'dez' });
    expect(await findByText('Dez · DEZ')).toBeTruthy();
    expect(queryByTestId('restaurant-linked-coupon')).toBeNull();
  });

  it('não mostra preço quando o restaurante não cadastrou o preço médio', async () => {
    mockGetRestaurant.mockResolvedValue({ ...buildRestaurant('casual_dining'), averagePriceCents: null });
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));

    const { findByText, queryByText } = renderScreen();

    expect(await findByText('Cardápio')).toBeTruthy();
    expect(queryByText(/Preço médio/)).toBeNull();
  });

  it.each(SERVICE_MODELS)('shows the three journey actions for %s', async (serviceModel) => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant(serviceModel));
    mockGetCapabilities.mockResolvedValue(buildContract(serviceModel));

    const { findByText, queryByText } = renderScreen();

    expect(await findByText('Escanear QR')).toBeTruthy();
    expect(queryByText('Reservar')).toBeTruthy();
    expect(queryByText('Fila Virtual')).toBeTruthy();
  });

  it.each(SERVICE_MODELS)('never offers "Chamar Garçom" on the %s page', async (serviceModel) => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant(serviceModel));
    // staffCalls ligado: a ausência é decisão da tela, não falta de capability.
    mockGetCapabilities.mockResolvedValue(buildContract(serviceModel, { staffCalls: true }));

    const { findByText, queryByText } = renderScreen();

    await findByText('Escanear QR');
    expect(queryByText('Chamar Garçom')).toBeNull();
  });

  it('hides a journey action the restaurant capabilities disable', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(
      buildContract('quick_service', { tableSession: false, staffCalls: false }),
    );

    const { findByText, queryByText } = renderScreen();

    expect(await findByText('Fila Virtual')).toBeTruthy();
    expect(queryByText('Reservar')).toBeTruthy();
    expect(queryByText('Escanear QR')).toBeNull();
  });
});

const quickContract = (overrides: Partial<RestaurantCapabilityContract['capabilities']> = {}) =>
  buildContract('quick_service', {
    reservations: false, virtualQueue: false, tableSession: false, staffCalls: false,
    prepaidRequired: true, orderAhead: true, pickupSlots: true, pickupCode: true, ...overrides,
  });

describe('RestaurantScreen — Quick Service: o totem dentro do app (ADR-013)', () => {
  it('mostra "Fazer pedido" e "Agendar retirada" no lugar de QR, reserva e fila', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());

    const { findByText, queryByText } = renderScreen();

    expect(await findByText('Fazer pedido')).toBeTruthy();
    expect(queryByText('Agendar retirada')).toBeTruthy();
    expect(queryByText('Escanear QR')).toBeNull();
    expect(queryByText('Reservar')).toBeNull();
    expect(queryByText('Fila Virtual')).toBeNull();
  });

  it('mostra o estado de pedidos, o tempo de preparo e o local de retirada', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());

    const { findByText, queryByText } = renderScreen();

    expect(await findByText(/Aceitando pedidos/)).toBeTruthy();
    expect(queryByText(/Preparo em ~12 min/)).toBeTruthy();
    expect(queryByText('Retirada: Balcão 3')).toBeTruthy();
    expect(queryByText('Como funciona')).toBeTruthy();
  });

  it('o botão "Fazer pedido" abre o cardápio', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());

    const { findByText, navigation } = renderScreen();
    fireEvent.press(await findByText('Fazer pedido'));

    await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith('Menu', { restaurantId: 'r1' }));
  });

  it('APP-02: o toque relê o status; o "encerrado" de antes da meia-noite não prende', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());
    const status = (acceptingOrders: boolean) => ({
      r1: {
        restaurantId: 'r1', state: acceptingOrders ? 'open' : 'closing', acceptingOrders, isOpen: true, paused: false, closesAt: null,
        acceptsUntilMinutes: null, pickupLocation: null, estimatedPrepMinutes: 10, ordersInQueue: 0,
      },
    });
    mockGetQuickStatus.mockResolvedValue(status(false));
    const { findByText, navigation } = renderScreen();
    const button = await findByText('Fazer pedido');
    await waitFor(() => expect(mockGetQuickStatus).toHaveBeenCalled());
    mockGetQuickStatus.mockResolvedValue(status(true));
    fireEvent.press(button);
    await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith('Menu', { restaurantId: 'r1' }));
  });

  it('APP-02: aberto de 00:00 às 23:59, passada a meia-noite a página sai de "Encerrando pedidos" sem tocar em nada', async () => {
    jest.useFakeTimers();
    try {
      mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
      mockGetCapabilities.mockResolvedValue(quickContract());
      const status = (state: string) => ({
        r1: {
          restaurantId: 'r1', state, acceptingOrders: state === 'open', isOpen: true, paused: false, closesAt: null,
          acceptsUntilMinutes: null, pickupLocation: null, estimatedPrepMinutes: 10, ordersInQueue: 0,
        },
      });
      mockGetQuickStatus.mockResolvedValue(status('closing'));
      const { getByText, queryByText } = renderScreen();
      // Com timers falsos o findByText não termina: avança o relógio na mão e usa getByText.
      await act(async () => { await jest.advanceTimersByTimeAsync(1_000); });
      expect(getByText('Encerrando pedidos')).toBeTruthy();
      mockGetQuickStatus.mockResolvedValue(status('open'));
      await act(async () => { await jest.advanceTimersByTimeAsync(61_000); });
      expect(queryByText('Encerrando pedidos')).toBeNull();
      expect(getByText('Aceitando pedidos')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('não leva ao cardápio como se tudo estivesse bem quando os pedidos estão pausados', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());
    mockGetQuickStatus.mockResolvedValue({
      r1: {
        restaurantId: 'r1', state: 'paused', acceptingOrders: false, isOpen: true, paused: true, closesAt: null,
        acceptsUntilMinutes: null, pickupLocation: null, estimatedPrepMinutes: 10, ordersInQueue: 0,
      },
    });

    const { findByText, navigation } = renderScreen();
    await findByText('Pedidos pausados');
    fireEvent.press(await findByText('Fazer pedido'));

    expect(navigation.navigate).not.toHaveBeenCalledWith('Menu', expect.anything());
  });

  it('com pedido em andamento mostra "Meus pedidos"; só com histórico, "Pedir novamente"', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());
    const order = (id: string, fulfillmentStatus: string) => ({
      id, restaurantId: 'r1', serviceModel: 'quick_service', fulfillmentStatus, paymentStatus: 'confirmed', items: [],
    });

    mockListOrders.mockResolvedValue({ data: [order('o1', 'preparing')], nextCursor: null });
    const first = renderScreen();
    expect(await first.findByText('Meus pedidos')).toBeTruthy();
    expect(first.queryByText('Pedir novamente')).toBeNull();
    first.unmount();

    mockListOrders.mockResolvedValue({ data: [order('o0', 'picked_up')], nextCursor: null });
    const second = renderScreen();
    expect(await second.findByText('Pedir novamente')).toBeTruthy();
    expect(second.queryByText('Meus pedidos')).toBeNull();
  });

  it('sem a capability orderAhead o servidor decide: nada de ações Quick', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract({ orderAhead: false }));

    const { findByText, queryByText } = renderScreen();

    await findByText('Cardápio');
    expect(queryByText('Fazer pedido')).toBeNull();
    expect(mockGetQuickStatus).not.toHaveBeenCalled();
  });

  it('não mostra lotação de mesas onde não há mesa', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('quick_service'));
    mockGetCapabilities.mockResolvedValue(quickContract());
    mockGetLiveStatus.mockResolvedValue({
      restaurantId: 'r1', isOpen: true, opensAt: null, closesAt: '22:00', groupsWaiting: 0,
      estimatedWaitMinutes: 0, occupancyLevel: 'baixa', occupancyRatio: 0.2, occupancyPercent: 20,
    });

    const { findByText, queryByText } = renderScreen();

    await findByText('Status Agora');
    expect(queryByText('Lotação:')).toBeNull();
  });
});

describe('RestaurantScreen — amenity chips are capped and responsive', () => {
  it('shows at most the width limit inline and hides the rest behind the "…" chip', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('casual_dining'));
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));

    const limit = amenityChipLimitForWidth(Dimensions.get('window').width);
    expect(limit).toBeLessThanOrEqual(6);

    const { findByText, queryByText } = renderScreen();

    await findByText(AMENITY_LABELS[0]);
    for (const label of AMENITY_LABELS.slice(0, limit)) {
      expect(queryByText(label)).toBeTruthy();
    }
    for (const label of AMENITY_LABELS.slice(limit)) {
      expect(queryByText(label)).toBeNull();
    }
    expect(queryByText(`+${AMENITY_LABELS.length - limit}`)).toBeTruthy();
  });

  it('opens a sheet with every amenity when the "…" chip is pressed', async () => {
    mockGetRestaurant.mockResolvedValue(buildRestaurant('fine_dining'));
    mockGetCapabilities.mockResolvedValue(buildContract('fine_dining'));

    const limit = amenityChipLimitForWidth(Dimensions.get('window').width);
    const { findByText, getByLabelText, getAllByText, queryByText } = renderScreen();

    await findByText(AMENITY_LABELS[0]);
    fireEvent.press(getByLabelText(`Ver todas as ${AMENITY_LABELS.length} características do restaurante`));

    await waitFor(() => expect(queryByText('O que este restaurante oferece')).toBeTruthy());
    for (const label of AMENITY_LABELS.slice(limit)) {
      expect(queryByText(label)).toBeTruthy();
    }
    // The first chips now appear twice: inline and inside the sheet.
    expect(getAllByText(AMENITY_LABELS[0]).length).toBe(2);
  });

  it('caps at six chips and only narrows below a phone width', () => {
    for (const width of [320, 360, 390, 430, 768, 1024]) {
      expect(amenityChipLimitForWidth(width)).toBeLessThanOrEqual(6);
      expect(amenityChipLimitForWidth(width)).toBeGreaterThanOrEqual(4);
    }
    // A regular phone gets the full six; only very narrow devices show fewer.
    expect(amenityChipLimitForWidth(390)).toBe(6);
    expect(amenityChipLimitForWidth(320)).toBeLessThan(amenityChipLimitForWidth(390));
  });
});

describe('restaurantAmenityChips — every tag vocabulary reads the same way', () => {
  it('labels fine dining ambiance tags instead of showing the raw key', () => {
    const restaurant = {
      ...buildRestaurant('fine_dining'),
      serviceConfig: { amenities: ['bar', 'cafe'] },
    } as any;

    expect(restaurantAmenityChips(restaurant).map((chip) => chip.label)).toEqual(['Bar', 'Café']);
  });

  it('falls back to cuisine tags when a restaurant has no amenities', () => {
    const restaurant = {
      ...buildRestaurant('quick_service'),
      serviceConfig: {},
      cuisineTypes: ['burgers', 'acai'],
    } as any;

    expect(restaurantAmenityChips(restaurant).map((chip) => chip.label)).toEqual(['Burgers', 'Açaí']);
  });

  it('keeps unknown tags as free text', () => {
    const restaurant = {
      ...buildRestaurant('fine_dining'),
      serviceConfig: { amenities: ['Vista panorâmica'] },
    } as any;

    expect(restaurantAmenityChips(restaurant).map((chip) => chip.label)).toEqual(['Vista panorâmica']);
  });
});

describe('RestaurantScreen — pop-up de horários', () => {
  const liveStatus = {
    restaurantId: 'r1', isOpen: false, opensAt: '19:00', closesAt: null, groupsWaiting: 0,
    estimatedWaitMinutes: 0, occupancyLevel: 'low', occupancyRatio: 0, occupancyPercent: 0,
    tablesTotal: 4, tablesOccupied: 0,
  };
  const everyDay = (day: unknown) => Object.fromEntries(
    ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((key) => [key, day]),
  );

  it('abre ao tocar no status, com os turnos cadastrados e dias fechados', async () => {
    mockGetRestaurant.mockResolvedValue({
      ...buildRestaurant('casual_dining'),
      openingHours: {
        ...everyDay({ closed: false, shifts: [{ open: '11:00', close: '14:00' }, { open: '19:00', close: '23:00' }] }),
        sunday: { closed: true, shifts: [] },
      },
    });
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockGetLiveStatus.mockResolvedValue(liveStatus);

    const { findByText, getByLabelText, getAllByText, queryByText } = renderScreen();

    expect(await findByText('Fechado · abre às 19:00')).toBeTruthy();
    expect(queryByText('Horários de funcionamento')).toBeNull();

    fireEvent.press(getByLabelText('Ver horários de funcionamento'));

    expect(await findByText('Horários de funcionamento')).toBeTruthy();
    expect(getAllByText('11:00–14:00 · 19:00–23:00').length).toBe(6);
    expect(getAllByText('Fechado').length).toBe(1);
    expect(queryByText('Horário não informado pelo restaurante.')).toBeNull();
  });

  it('avisa quando o restaurante não cadastrou horário', async () => {
    mockGetRestaurant.mockResolvedValue({ ...buildRestaurant('casual_dining'), openingHours: {} });
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockGetLiveStatus.mockResolvedValue({ ...liveStatus, opensAt: null });

    const { findByText, findByLabelText } = renderScreen();

    fireEvent.press(await findByLabelText('Ver horários de funcionamento'));
    expect(await findByText('Horário não informado pelo restaurante.')).toBeTruthy();
  });
});

describe('RestaurantScreen — restaurante com mais de uma experiência (ADR-017)', () => {
  const dualRestaurant = () => ({ ...buildRestaurant('casual_dining'), serviceModels: ['casual_dining', 'quick_service'] });
  const contractFor = (model: ServiceModel) => buildContract(model, model === 'quick_service'
    ? { orderAhead: true, pickupSlots: true, tableSession: false, reservations: false, virtualQueue: false }
    : {});

  beforeEach(() => {
    mockGetRestaurant.mockResolvedValue(dualRestaurant());
    mockGetCapabilities.mockImplementation((_id: string, model: ServiceModel) => Promise.resolve(contractFor(model)));
  });

  it('sem categoria escolhida, abre no tipo principal e oferece o seletor Na mesa | Retirada', async () => {
    const { findByTestId, queryByText } = renderScreen();

    expect(await findByTestId('experience-table')).toBeTruthy();
    expect(await findByTestId('experience-pickup')).toBeTruthy();
    expect(mockGetCapabilities).toHaveBeenCalledWith('r1', 'casual_dining');
    expect(queryByText('Fazer pedido')).toBeNull();
  });

  it('vindo do chip Quick, abre direto na jornada de retirada', async () => {
    const { findByText } = renderScreen({ serviceModel: 'quick_service' });

    expect(await findByText('Fazer pedido')).toBeTruthy();
    expect(mockGetCapabilities).toHaveBeenCalledWith('r1', 'quick_service');
  });

  it('trocar o seletor para Retirada mostra as ações do Quick', async () => {
    const { findByTestId, findByText, navigation } = renderScreen();

    fireEvent.press(await findByTestId('experience-pickup'));

    expect(await findByText('Fazer pedido')).toBeTruthy();
    expect(navigation.setParams).toHaveBeenCalledWith({ serviceModel: 'quick_service' });
  });

  it('restaurante de uma experiência só não mostra seletor', async () => {
    mockGetRestaurant.mockResolvedValue({ ...buildRestaurant('casual_dining'), serviceModels: ['casual_dining'] });
    const { findByText, queryByTestId } = renderScreen();

    expect(await findByText('Cardápio')).toBeTruthy();
    expect(queryByTestId('experience-selector')).toBeNull();
  });
});

describe('RestaurantDetailView — journey buttons stay on one row', () => {
  // 375 SE/mini · 390/393 iPhone 12–15 · 402 17 Pro · 428 13 Pro Max · 430/440 Pro Max.
  it.each([375, 390, 393, 402, 414, 428, 430, 440])('three buttons fit a %ipt wide screen', (width) => {
    const itemWidth = journeyButtonWidth(width, 3);
    const available = width - 16 * 2;
    expect(Number.isInteger(itemWidth)).toBe(true);
    expect(itemWidth * 3 + 10 * 2).toBeLessThanOrEqual(available);
  });
});

describe('hasNoFreeTable — sem mesa livre, o QR não abre mesa', () => {
  const base = {
    restaurantId: 'r1', isOpen: true, opensAt: null, closesAt: null, groupsWaiting: 0,
    estimatedWaitMinutes: 0, occupancyLevel: 'alta' as const, occupancyRatio: 1, occupancyPercent: 100,
  };

  it('sem status ou sem mesas cadastradas não bloqueia a leitura', () => {
    expect(hasNoFreeTable(null)).toBe(false);
    expect(hasNoFreeTable(undefined)).toBe(false);
    expect(hasNoFreeTable({ ...base, tablesTotal: 0, tablesOccupied: 0, tablesAvailable: 0 })).toBe(false);
  });

  it('bloqueia quando nenhuma mesa está livre, contando reservada e em limpeza como indisponível', () => {
    expect(hasNoFreeTable({ ...base, tablesTotal: 5, tablesOccupied: 5, tablesAvailable: 0 })).toBe(true);
    expect(hasNoFreeTable({ ...base, tablesTotal: 5, tablesOccupied: 3, tablesAvailable: 0 })).toBe(true);
    expect(hasNoFreeTable({ ...base, tablesTotal: 5, tablesOccupied: 4, tablesAvailable: 1 })).toBe(false);
  });

  it('antes da migration (tablesAvailable null) usa total menos ocupadas', () => {
    expect(hasNoFreeTable({ ...base, tablesTotal: 5, tablesOccupied: 5, tablesAvailable: null })).toBe(true);
    expect(hasNoFreeTable({ ...base, tablesTotal: 5, tablesOccupied: 4, tablesAvailable: null })).toBe(false);
  });
});

describe('RestaurantScreen — restaurante lotado desativa o Escanear QR', () => {
  const live = (tablesAvailable: number) => ({
    restaurantId: 'r1', isOpen: true, opensAt: null, closesAt: '23:00', groupsWaiting: 2,
    estimatedWaitMinutes: 20, occupancyLevel: 'alta', occupancyRatio: 1, occupancyPercent: 100,
    tablesTotal: 4, tablesOccupied: 4 - tablesAvailable, tablesAvailable,
  });
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockGetRestaurant.mockResolvedValue(buildRestaurant('casual_dining'));
  });
  afterEach(() => alertSpy.mockRestore());

  it('com mesa livre, o QR abre o scanner e não há aviso', async () => {
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockGetLiveStatus.mockResolvedValue(live(1));

    const { findByTestId, queryByTestId, queryByText, navigation } = renderScreen();

    fireEvent.press(await findByTestId('journey-action-scan'));
    expect(navigation.navigate).toHaveBeenCalledWith('QrScanner', expect.objectContaining({ contextRestaurantId: 'r1' }));
    expect(queryByTestId('restaurant-entry-notice')).toBeNull();
    expect(queryByText('Lotado')).toBeNull();
  });

  it('sem mesa livre, apaga o QR com "Lotado", avisa e leva para a fila virtual', async () => {
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockGetLiveStatus.mockResolvedValue(live(0));

    const { findByText, getByTestId, navigation } = renderScreen();

    expect(await findByText('Lotado')).toBeTruthy();
    expect(getByTestId('journey-action-scan').props.accessibilityLabel).toBe('Escanear QR, Lotado');
    expect(await findByText('Restaurante lotado')).toBeTruthy();
    expect(await findByText(/Todas as mesas estão ocupadas/)).toBeTruthy();

    fireEvent.press(getByTestId('restaurant-entry-notice-action'));
    expect(navigation.navigate).toHaveBeenCalledWith('Waitlist', { restaurantId: 'r1' });
  });

  it('tocar no QR apagado confirma no servidor, explica e oferece a fila — nunca abre o scanner', async () => {
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockGetLiveStatus.mockResolvedValue(live(0));

    const { findByText, getByTestId, navigation } = renderScreen();
    await findByText('Lotado');
    const callsBefore = mockGetLiveStatus.mock.calls.length;

    fireEvent.press(getByTestId('journey-action-scan'));

    await waitFor(() => expect(alertSpy).toHaveBeenCalled());
    expect(mockGetLiveStatus.mock.calls.length).toBeGreaterThan(callsBefore);
    const [title, , buttons] = alertSpy.mock.calls[0];
    expect(title).toBe('Restaurante lotado');
    buttons.find((button: { text: string }) => button.text === 'Entrar na fila').onPress();
    expect(navigation.navigate).toHaveBeenCalledWith('Waitlist', { restaurantId: 'r1' });
    expect(navigation.navigate).not.toHaveBeenCalledWith('QrScanner', expect.anything());
  });

  it('se uma mesa liberou desde a última leitura, o toque já abre o scanner', async () => {
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
    mockGetLiveStatus.mockResolvedValue(live(0));

    const { findByText, getByTestId, navigation } = renderScreen();
    await findByText('Lotado');
    mockGetLiveStatus.mockResolvedValue(live(1));

    fireEvent.press(getByTestId('journey-action-scan'));

    await waitFor(() => expect(navigation.navigate).toHaveBeenCalledWith('QrScanner', expect.anything()));
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('sem fila virtual, avisa que está lotado sem oferecer a fila', async () => {
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining', { virtualQueue: false }));
    mockGetLiveStatus.mockResolvedValue(live(0));

    const { findByText, queryByTestId, queryByText } = renderScreen();

    expect(await findByText('Restaurante lotado')).toBeTruthy();
    expect(queryByTestId('restaurant-entry-notice-action')).toBeNull();
    expect(queryByText(/fila virtual/)).toBeNull();
  });
});

describe('RestaurantScreen — a comanda é a casa do cliente (ADR-021)', () => {
  const live = (over: Record<string, unknown> = {}) => ({
    restaurantId: 'r1', isOpen: true, opensAt: null, closesAt: '23:00', groupsWaiting: 0,
    estimatedWaitMinutes: 0, occupancyLevel: 'baixa', occupancyRatio: 0.13, occupancyPercent: 13,
    tablesTotal: 10, tablesOccupied: 1, tablesAvailable: 9, ...over,
  });
  const visitHere = { restaurantId: 'r1', tableId: 't1', tableSessionId: 's1', tableNumber: 'Salão 1' };
  const main = { name: 'Main', key: 'Main-1' };
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockGetRestaurant.mockResolvedValue(buildRestaurant('casual_dining'));
    mockGetCapabilities.mockResolvedValue(buildContract('casual_dining'));
  });
  afterEach(() => alertSpy.mockRestore());

  it('fechado: QR e Fila desabilitados com "Abre às 19:00", só Reservar ativo, sem lotação', async () => {
    mockGetLiveStatus.mockResolvedValue(live({ isOpen: false, opensAt: '19:00', closesAt: null }));

    const { findAllByText, getByTestId, queryByText, navigation } = renderScreen();

    expect((await findAllByText('Abre às 19:00')).length).toBeGreaterThanOrEqual(2);
    expect(getByTestId('journey-action-scan').props.accessibilityLabel).toBe('Escanear QR, Abre às 19:00');
    expect(getByTestId('journey-action-waitlist').props.accessibilityLabel).toBe('Fila Virtual, Abre às 19:00');
    expect(queryByText('Lotação:')).toBeNull();

    fireEvent.press(getByTestId('journey-action-scan'));
    expect(alertSpy.mock.calls[0][0]).toBe('Restaurante fechado');
    expect(navigation.navigate).not.toHaveBeenCalledWith('QrScanner', expect.anything());

    fireEvent.press(getByTestId('journey-action-reserve'));
    expect(navigation.navigate).toHaveBeenCalledWith('CreateReservation', expect.objectContaining({ restaurantId: 'r1' }));
  });

  it('com comanda aqui: as três portas somem e "Ver minha comanda" leva à comanda', async () => {
    mockGetLiveStatus.mockResolvedValue(live());
    mockGetActiveVisit.mockResolvedValue(visitHere);

    const { findByTestId, queryByTestId, navigation } = renderScreen();

    fireEvent.press(await findByTestId('restaurant-comanda-card'));
    expect(queryByTestId('journey-action-scan')).toBeNull();
    expect(queryByTestId('journey-action-reserve')).toBeNull();
    expect(queryByTestId('journey-action-waitlist')).toBeNull();
    expect(navigation.dispatch).toHaveBeenCalledWith(
      CommonActions.reset({ index: 1, routes: [main, { name: 'Cart' }] }),
    );
  });

  it('sem comanda aqui, o Cardápio abre no modo expositivo', async () => {
    mockGetLiveStatus.mockResolvedValue(live());

    const { findByText, navigation } = renderScreen();

    fireEvent.press(await findByText('Cardápio'));
    expect(navigation.navigate).toHaveBeenCalledWith('Menu', { restaurantId: 'r1', browse: true });
  });

  it('com comanda aqui, o Cardápio abre dentro da comanda: o voltar cai nela', async () => {
    mockGetLiveStatus.mockResolvedValue(live());
    mockGetActiveVisit.mockResolvedValue(visitHere);

    const { findByTestId, findByText, navigation } = renderScreen();
    await findByTestId('restaurant-comanda-card');

    fireEvent.press(await findByText('Cardápio'));
    expect(navigation.dispatch).toHaveBeenCalledWith(
      CommonActions.reset({ index: 2, routes: [main, { name: 'Cart' }, { name: 'Menu', params: { restaurantId: 'r1' } }] }),
    );
    expect(navigation.navigate).not.toHaveBeenCalledWith('Menu', expect.anything());
  });

  it('sem saldo: "Mesa · Sair da mesa"; com saldo: "Pagar minha parte" leva à conta, sem sair', async () => {
    mockGetLiveStatus.mockResolvedValue(live());
    mockGetActiveVisit.mockResolvedValue(visitHere);

    const first = renderScreen();
    expect(await first.findByText('Mesa Salão 1 · Sair da mesa')).toBeTruthy();
    first.unmount();

    mockGetMyBalance.mockResolvedValue({ owedCents: 4500, hasConsumption: true, isHost: true });
    const { findByText, navigation } = renderScreen();
    fireEvent.press(await findByText('Mesa Salão 1 · Pagar minha parte'));
    // Resposta 49: o titular paga a parte dele ou passa a titularidade; nunca sai deixando a comanda.
    const [title, , buttons] = alertSpy.mock.calls[alertSpy.mock.calls.length - 1] as [string, string, { text: string; onPress?: () => void }[]];
    expect(title).toBe('Você é o titular desta mesa');
    buttons.find((b) => b.text === 'Pagar minha parte')!.onPress!();
    expect(navigation.dispatch).toHaveBeenCalledWith(
      CommonActions.reset({ index: 2, routes: [main, { name: 'Cart' }, { name: 'FecharConta', params: { tableSessionId: 's1' } }] }),
    );
  });

  it('comanda em outro restaurante: QR e Fila bloqueados e a mensagem leva à comanda atual', async () => {
    mockGetLiveStatus.mockResolvedValue(live());
    mockGetActiveVisit.mockResolvedValue({ ...visitHere, restaurantId: 'r2', restaurantName: 'Parrilaria Noowe' });

    const { findByTestId, getByTestId, navigation } = renderScreen();
    const scan = await findByTestId('journey-action-scan');
    await waitFor(() => expect(scan.props.accessibilityLabel).toBe('Escanear QR, Comanda ativa'));
    expect(getByTestId('journey-action-reserve').props.accessibilityLabel).toBe('Reservar');

    fireEvent.press(scan);
    const [title, message, buttons] = alertSpy.mock.calls[0];
    expect(title).toBe('Você já está em uma comanda');
    expect(message).toBe('Você já está na Mesa Salão 1 da Parrilaria Noowe. Encerre a comanda para continuar.');
    buttons.find((button: { text: string }) => button.text === 'Ver minha comanda').onPress();
    expect(navigation.dispatch).toHaveBeenCalled();
  });
});

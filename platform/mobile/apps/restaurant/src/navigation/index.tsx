/**
 * Restaurant App Navigation — V2 production flow
 *
 * Auth stack + bottom tabs (Liquid Glass) + stack modals for telas secundárias V2.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import * as WebBrowser from 'expo-web-browser';
import { authService } from '@/shared/services/auth';
import { StaffPushBridge, StaffPushOpener } from './StaffPushBridge';
import { StaffInviteBridge } from './StaffInviteBridge';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import { socialAuthService } from '@/shared/services/social-auth';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { logger } from '@/shared/utils/logger';
import {
  isAppleAuthProviderConfigured,
  isBiometricAuthConfigured,
  isGoogleAuthProviderConfigured,
} from '@/shared/config/auth-providers';
import { captureException } from '@/shared/config/sentry';
import { showErrorToast } from '@/shared/utils/error-handler';
import {
  fadeScreenOptions,
  modalScreenOptions,
  scaleFadeScreenOptions,
  defaultScreenOptions,
} from '@/shared/config/navigation-animations';
import { RestaurantTabBar } from '../components/navigation/RestaurantTabBar';
import { liquidGlassTabNavigatorScreenOptions } from '@okinawa/shared/components/LiquidGlassBottomNav';
import {
  WelcomeScreen,
  PhoneAuthScreen,
  PhoneRegisterScreen,
  BiometricEnrollmentScreen,
  AuthCallbackScreen,
  ResetPasswordScreen,
} from '@/shared/screens/auth';
import { PrivacyPolicyScreen, TermsOfServiceScreen, ReConsentScreen } from '@/shared/screens/legal';
import { MaintenanceScreen } from '@/shared/screens/MaintenanceScreen';
import { useMaintenanceCheck } from '@/shared/hooks/useMaintenanceCheck';
import { onConsentRequired } from '@/shared/services/api';
import { supabaseAuthAdapter } from '@/shared/services/supabase-auth';
import { LEGAL_VERSIONS } from '@/shared/config/legal';
import ApiService from '@okinawa/shared/services/api';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import PostSignupRoleScreen from '../screens/auth/PostSignupRoleScreen';
import WaitingAccessScreen from '../screens/auth/WaitingAccessScreen';
import CreateRestaurantScreen from '../screens/auth/CreateRestaurantScreen';
import { RESTAURANT_BRANDING } from '../constants/branding';
import {
  clearRoleIntent,
  getRoleIntent,
  setRoleIntent,
  type RoleIntent,
} from '../services/role-intent';
import { getOptionalSupabaseSessionUser } from '@okinawa/shared/services/supabase-auth';

// V2 production screens
import OwnerHubScreen from '../screens/v2/OwnerHubScreen';
import OrdersScreen from '../screens/v2/OrdersScreen';
import KitchenDisplayScreen from '../screens/v2/KitchenDisplayScreen';
import TablesScreen from '../screens/v2/TablesScreen';
import SettingsScreen from '../screens/v2/SettingsScreen';
import BarKDSScreen from '../screens/v2/BarKDSScreen';
import ExpeditionScreen from '../screens/v2/ExpeditionScreen';
import MenuScreen from '../screens/v2/MenuScreen';
import ReservationsScreen from '../screens/v2/ReservationsScreen';
import StaffScreen from '../screens/v2/StaffScreen';
import TipsScreen from '../screens/v2/TipsScreen';
import FinancialScreen from '../screens/v2/FinancialScreen';
import ReportsScreen from '../screens/v2/ReportsScreen';
import ReviewsScreen from '../screens/v2/ReviewsScreen';
import PromotionsScreen from '../screens/v2/PromotionsScreen';
import { COUPON_ROLES } from '../screens/v2/shared/CouponsEntry';
import LoyaltyScreen from '../screens/v2/LoyaltyScreen';
import RoleDashboardScreen from '../screens/v2/RoleDashboardScreen';
import WaiterScreen from '../screens/v2/WaiterScreen';
import MaitreScreen from '../screens/v2/MaitreScreen';
import QRGeneratorScreen from '../screens/v2/QRGeneratorScreen';
import QRBatchScreen from '../screens/v2/QRBatchScreen';
import OrderPaymentScreen from '../screens/v2/OrderPaymentScreen';
import RestaurantSelectorScreen from '../screens/v2/RestaurantSelectorScreen';
import ServiceConfigScreen from '../screens/v2/ServiceConfigScreen';
import WaitlistScreen from '../screens/v2/WaitlistScreen';
import CallsScreen from '../screens/v2/CallsScreen';
import CapacityRequestsScreen from '../screens/v2/CapacityRequestsScreen';
import CasualDiningScreen from '../screens/v2/CasualDiningScreen';
import FineDiningScreen from '../screens/v2/FineDiningScreen';
import QuickServiceScreen from '../screens/v2/QuickServiceScreen';
import QuickOrdersScreen from '../screens/v2/QuickOrdersScreen';
import RestaurantProfileScreen from '../screens/v2/RestaurantProfileScreen';
import BusinessHoursScreen from '../screens/v2/BusinessHoursScreen';
import NotificationSettingsScreen from '../screens/v2/NotificationSettingsScreen';
import PaymentSettingsScreen from '../screens/v2/PaymentSettingsScreen';
import CustomersScreen from '../screens/v2/CustomersScreen';
import ShiftsScreen from '../screens/v2/ShiftsScreen';
import IntegrationsScreen from '../screens/v2/IntegrationsScreen';
import ConfigExperienceScreen from '../screens/v2/config/ConfigExperienceScreen';
import ConfigFloorScreen from '../screens/v2/config/ConfigFloorScreen';
import ConfigKitchenScreen from '../screens/v2/config/ConfigKitchenScreen';
import ConfigPaymentsScreen from '../screens/v2/config/ConfigPaymentsScreen';
import PaymentAccountScreen from '../screens/v2/config/PaymentAccountScreen';
import ConfigMarketplaceScreen from '../screens/v2/config/ConfigMarketplaceScreen';
import PlanScreen from '../screens/v2/config/PlanScreen';
import AuditScreen from '../screens/v2/config/AuditScreen';
import FiscalSetupScreen from '../screens/fiscal/FiscalSetupScreen';
import FiscalDocumentsScreen from '../screens/fiscal/FiscalDocumentsScreen';
import UserAccountScreen from '../screens/v2/UserAccountScreen';
import { RestaurantRoleProvider, useRestaurantRole, RestaurantRole, getCurrentServerRole, isOperationalRole } from '../contexts/RestaurantRoleContext';
import type { ServiceTypeFeatureKey } from '@okinawa/shared/config/service-types';

WebBrowser.maybeCompleteAuthSession();

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function BootFallback() {
  return (
    <View style={bootStyles.container}>
      <ActivityIndicator size="large" color="#FF6B35" />
      <Text style={bootStyles.label}>Carregando Noowe Restaurant...</Text>
    </View>
  );
}

const bootStyles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: 24,
  },
  label: {
    marginTop: 16,
    color: '#1A1A1A',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

/** Renders the screen only if the authenticated user's server role is allowed. */
function withRoleGuard<P extends object>(
  Component: React.ComponentType<P>,
  allowedRoles: RestaurantRole[],
): React.ComponentType<P> {
  return function RoleGuardedScreen(props: P) {
    const { serverRole, serverRoles, roleLoading } = useRestaurantRole();
    if (roleLoading) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#FF6B35" />
        </View>
      );
    }
    // null means user has no role record — deny by default, never allow through
    if (!serverRole || !allowedRoles.some((allowed) => serverRoles.includes(allowed))) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#1A1A1A', marginBottom: 8 }}>
            Acesso restrito
          </Text>
          {serverRole ? (
            <Text style={{ color: '#6B7280', textAlign: 'center' }}>
              {`Seu perfil (${serverRole}) não tem permissão para acessar esta área.`}
            </Text>
          ) : <NoAccessReason />}
        </View>
      );
    }
    return <Component {...props} />;
  };
}

/** MX-26: quem foi desativado vê de qual restaurante e o motivo, não uma mensagem genérica. */
function NoAccessReason() {
  const [info, setInfo] = React.useState<{ restaurantName: string; reason: string | null } | null>(null);
  React.useEffect(() => {
    let alive = true;
    supabaseApiAdapter.getMyDeactivation().then((d) => { if (alive) setInfo(d); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return (
    <Text style={{ color: '#6B7280', textAlign: 'center' }}>
      {info
        ? `Seu acesso a ${info.restaurantName} foi desativado${info.reason ? `: ${info.reason}` : '.'} Fale com o gerente ou o dono.`
        : 'Sem permissão de acesso. Contacte o administrador do restaurante.'}
    </Text>
  );
}

/** Keeps operational screens aligned with the journey exposed to customers. */
function withServiceGuard<P extends object>(
  Component: React.ComponentType<P>,
  requiredFeatures: ServiceTypeFeatureKey[],
  unavailableMessage: string,
): React.ComponentType<P> {
  return function ServiceGuardedScreen(props: P) {
    const { restaurantId, restaurantsLoading, serviceFeatures, serviceType } = useRestaurantRole();
    if (restaurantId && restaurantsLoading) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#FF6B35" />
        </View>
      );
    }
    const available = requiredFeatures.some((feature) => serviceFeatures[feature]);
    if (!serviceType || !available) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: '#1A1A1A', marginBottom: 8 }}>
            Recurso fora desta jornada
          </Text>
          <Text style={{ color: '#6B7280', textAlign: 'center' }}>{unavailableMessage}</Text>
        </View>
      );
    }
    return <Component {...props} />;
  };
}

const GuardedLoyalty = withRoleGuard(LoyaltyScreen, ['owner']);
const GuardedFinancial = withRoleGuard(FinancialScreen, ['owner', 'manager']);
const GuardedPromotions = withRoleGuard(PromotionsScreen, [...COUPON_ROLES]);
const GuardedReports = withRoleGuard(ReportsScreen, ['owner', 'manager']);
const GuardedStaff = withRoleGuard(StaffScreen, ['owner', 'manager']);
const GuardedRestaurantProfile = withRoleGuard(RestaurantProfileScreen, ['owner', 'manager']);
const GuardedBusinessHours = withRoleGuard(BusinessHoursScreen, ['owner', 'manager']);
const GuardedServiceConfig = withRoleGuard(ServiceConfigScreen, ['owner', 'manager']);
const GuardedNotificationSettings = withRoleGuard(NotificationSettingsScreen, ['owner', 'manager']);
const GuardedPaymentSettings = withRoleGuard(PaymentSettingsScreen, ['owner', 'manager']);
const GuardedConfigExperience = withRoleGuard(ConfigExperienceScreen, ['owner', 'manager']);
const GuardedConfigFloor = withRoleGuard(ConfigFloorScreen, ['owner', 'manager']);
const GuardedConfigKitchen = withRoleGuard(ConfigKitchenScreen, ['owner', 'manager']);
const GuardedConfigPayments = withRoleGuard(ConfigPaymentsScreen, ['owner', 'manager']);
const GuardedPaymentAccount = withRoleGuard(PaymentAccountScreen, ['owner', 'manager']);
const GuardedPlan = withRoleGuard(PlanScreen, ['owner']);
const GuardedAudit = withRoleGuard(AuditScreen, ['owner', 'manager']);
const GuardedConfigMarketplace = withRoleGuard(ConfigMarketplaceScreen, ['owner', 'manager']);
const GuardedFiscalSetup = withRoleGuard(FiscalSetupScreen, ['owner', 'manager']);
const GuardedFiscalDocuments = withRoleGuard(FiscalDocumentsScreen, ['owner', 'manager']);
const GuardedWaiter = withRoleGuard(WaiterScreen, ['owner', 'manager', 'waiter', 'maitre']);
const GuardedBarKDS = withRoleGuard(BarKDSScreen, ['owner', 'manager', 'barman', 'chef']);
const GuardedExpedition = withRoleGuard(ExpeditionScreen, ['owner', 'manager', 'chef', 'waiter', 'maitre']);
// Configuração do Quick muda regras de dinheiro (tolerância, estorno): só dono e gerente.
const GuardedQuickService = withRoleGuard(QuickServiceScreen, ['owner', 'manager']);
// Painel de pedidos: quem atende o balcão. O servidor decide quem cancela depois do preparo.
const GuardedQuickOrders = withRoleGuard(QuickOrdersScreen, ['owner', 'manager', 'chef', 'cook', 'waiter', 'maitre']);
const GuardedMaitre = withRoleGuard(MaitreScreen, ['owner', 'manager', 'maitre']);
const GuardedKitchen = withRoleGuard(KitchenDisplayScreen, ['owner', 'manager', 'chef', 'cook']);
const GuardedMenu = withRoleGuard(MenuScreen, ['owner', 'manager', 'chef']);
const GuardedTips = withRoleGuard(TipsScreen, ['owner', 'manager', 'waiter']);
const GuardedReservations = withRoleGuard(ReservationsScreen, ['owner', 'manager', 'maitre']);
const GuardedCalls = withRoleGuard(CallsScreen, ['owner', 'manager', 'waiter', 'maitre']);
// Everyone on the floor sees over-capacity entries; the server decides who can resolve them.
const GuardedCapacityRequests = withRoleGuard(CapacityRequestsScreen, ['owner', 'manager', 'maitre', 'waiter']);
const GuardedTables = withRoleGuard(TablesScreen, ['owner', 'manager', 'maitre', 'waiter']);
const GuardedQRGenerator = withRoleGuard(QRGeneratorScreen, ['owner', 'manager']);
const GuardedQRBatch = withRoleGuard(QRBatchScreen, ['owner', 'manager']);
const GuardedCustomers = withRoleGuard(CustomersScreen, ['owner', 'manager']);
const GuardedShifts = withRoleGuard(ShiftsScreen, ['owner', 'manager']);
const GuardedIntegrations = withRoleGuard(IntegrationsScreen, ['owner', 'manager']);
const JourneyReservations = withServiceGuard(
  GuardedReservations,
  ['reservations'],
  'Reservas não fazem parte do tipo de serviço configurado para este restaurante.',
);
const JourneyWaitlist = withServiceGuard(
  WaitlistScreen,
  ['virtualQueue'],
  'Fila virtual não está habilitada para este restaurante.',
);
const JourneyCalls = withServiceGuard(
  GuardedCalls,
  ['callWaiter'],
  'Chamados de mesa não fazem parte do atendimento configurado.',
);
const JourneyCapacityRequests = withServiceGuard(
  GuardedCapacityRequests,
  ['tableManagement'],
  'Lotação de mesa não se aplica ao modelo de atendimento configurado.',
);
const JourneyTables = withServiceGuard(
  GuardedTables,
  ['tableManagement'],
  'Gestão de mesas não se aplica ao modelo de atendimento configurado.',
);
const JourneyWaiter = withServiceGuard(
  GuardedWaiter,
  ['callWaiter', 'tableManagement'],
  'A jornada configurada não utiliza atendimento de garçom em mesa.',
);
const JourneyMaitre = withServiceGuard(
  GuardedMaitre,
  ['reservations', 'virtualQueue', 'tableManagement'],
  'A jornada configurada não possui operação de salão ou recepção.',
);

interface AuthStackBodyProps {
  googleLoginAvailable: boolean;
  appleLoginAvailable: boolean;
  biometricLoginAvailable: boolean;
}

function AuthStackBody({
  googleLoginAvailable,
  appleLoginAvailable,
  biometricLoginAvailable,
}: AuthStackBodyProps) {
  const [authLoading, setAuthLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);

  const handleAppleLogin = useCallback(async () => {
    if (!appleLoginAvailable) return;
    setAuthLoading(true);
    try {
      const result = await socialAuthService.signInWithApple();
      if (result.success && result.idToken) {
        const authResult = await authService.socialLogin('apple', result.idToken);
        if (!authResult.success) {
          showErrorToast(new Error(authResult.error || 'Não foi possível entrar com Apple.'));
        }
      } else if (!result.success) {
        showErrorToast(new Error(result.error || 'Não foi possível entrar com Apple.'));
      } else {
        showErrorToast(new Error('A Apple não retornou uma credencial de acesso.'));
      }
    } catch (error) {
      logger.error('Apple login failed:', error);
      showErrorToast(error, 'Não foi possível entrar com Apple.');
    } finally {
      setAuthLoading(false);
    }
  }, [appleLoginAvailable]);

  const handleGoogleLogin = useCallback(async () => {
    if (!googleLoginAvailable) return;
    setAuthLoading(true);
    try {
      const result = await socialAuthService.signInWithGoogleOAuth();
      if (result.success && result.callbackUrl) {
        await authService.recoverSessionFromUrl(result.callbackUrl);
      } else if (!result.success) {
        showErrorToast(new Error(result.error || 'Não foi possível entrar com Google.'));
      } else {
        showErrorToast(new Error('O Google não retornou ao aplicativo.'));
      }
    } catch (error) {
      logger.error('Google login failed:', error);
      showErrorToast(error, 'Não foi possível entrar com Google.');
    } finally {
      setAuthLoading(false);
    }
  }, [googleLoginAvailable]);

  const handlePhoneLogin = useCallback((navigation: any) => {
    navigation.navigate('PhoneAuth');
  }, []);

  const handleBiometricLogin = useCallback(async () => {
    if (!biometricLoginAvailable) return;
    setBiometricLoading(true);
    try {
      const result = await authService.biometricLogin('supabase-session');
      if (!result.success) {
        logger.warn('Biometric login failed:', result.error);
        showErrorToast(new Error(result.error || 'Não foi possível entrar com biometria.'));
      }
    } catch (error) {
      logger.error('Biometric login error:', error);
      showErrorToast(error, 'Não foi possível entrar com biometria.');
    } finally {
      setBiometricLoading(false);
    }
  }, [biometricLoginAvailable]);

  const handleAuthSuccess = useCallback((result: any) => {
    logger.info('Auth success:', { userId: result.user?.id });
  }, []);

  return (
    <Stack.Navigator id="restaurant-auth-stack" screenOptions={fadeScreenOptions} initialRouteName="Login">
      <Stack.Screen name="Login" options={{ headerShown: false }}>
        {(props) => (
          <LoginScreen
            {...props}
            onAppleLogin={handleAppleLogin}
            onGoogleLogin={handleGoogleLogin}
            onBiometricLogin={handleBiometricLogin}
            googleLoginAvailable={googleLoginAvailable}
            appleLoginAvailable={appleLoginAvailable}
            loading={authLoading}
            biometricLoading={biometricLoading}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="AuthCallback" options={{ headerShown: false }}>
        {(props) => <AuthCallbackScreen {...props} />}
      </Stack.Screen>
      <Stack.Screen name="ResetPassword" options={{ headerShown: false }}>
        {(props) => <ResetPasswordScreen {...props} />}
      </Stack.Screen>
      <Stack.Screen name="Register" options={{ headerShown: false }}>
        {(props) => (
          <RegisterScreen
            {...props}
            onAppleLogin={handleAppleLogin}
            onGoogleLogin={handleGoogleLogin}
            onBiometricLogin={handleBiometricLogin}
            googleLoginAvailable={googleLoginAvailable}
            appleLoginAvailable={appleLoginAvailable}
            loading={authLoading}
            biometricLoading={biometricLoading}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Welcome" options={{ headerShown: false }}>
        {(props) => (
          <WelcomeScreen
            {...props}
            logoIconSource={RESTAURANT_BRANDING.icon}
            logoFullSource={RESTAURANT_BRANDING.logoFull}
            brandTitle="NOOWE Restaurant"
            googleLoginAvailable={googleLoginAvailable}
            appleLoginAvailable={appleLoginAvailable}
            biometricLoginAvailable={biometricLoginAvailable}
            onAppleLogin={handleAppleLogin}
            onGoogleLogin={handleGoogleLogin}
            onPhoneLogin={() => handlePhoneLogin(props.navigation)}
            onBiometricLogin={handleBiometricLogin}
            loading={authLoading}
            biometricLoading={biometricLoading}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="PhoneAuth" options={{ ...modalScreenOptions, headerShown: false }}>
        {(props) => <PhoneAuthScreen {...props} onSuccess={handleAuthSuccess} />}
      </Stack.Screen>
      <Stack.Screen name="PhoneRegister" options={{ headerShown: false }}>
        {(props) => (
          <PhoneRegisterScreen
            {...props}
            onSuccess={handleAuthSuccess}
            onBiometricPrompt={(enrollmentToken) =>
              props.navigation.navigate('BiometricEnrollment', {
                enrollmentToken,
                userId: enrollmentToken,
              })
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="BiometricEnrollment" options={{ headerShown: false }}>
        {(props) => (
          <BiometricEnrollmentScreen
            {...props}
            onComplete={() => props.navigation.reset({ index: 0, routes: [{ name: 'Login' }] })}
            onSkip={() => props.navigation.reset({ index: 0, routes: [{ name: 'Login' }] })}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="RestaurantSelector" component={RestaurantSelectorScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

function AuthStack() {
  const appleLoginAvailable = isAppleAuthProviderConfigured();
  const biometricLoginAvailable = isBiometricAuthConfigured();
  return (
    <AuthStackBody
      googleLoginAvailable={isGoogleAuthProviderConfigured()}
      appleLoginAvailable={appleLoginAvailable}
      biometricLoginAvailable={biometricLoginAvailable}
    />
  );
}

function MainTabs() {
  const { serviceFeatures } = useRestaurantRole();
  return (
    <>
      {/* F29: dentro da pilha. Fora dela, depois de trocar de unidade, o toque no push navegava antes de a pilha montar. */}
      <StaffPushOpener />
      <Tab.Navigator
        id="restaurant-main-tabs"
        initialRouteName="Hub"
        backBehavior="initialRoute"
        tabBar={(props) => <RestaurantTabBar {...props} />}
        screenOptions={{
          ...liquidGlassTabNavigatorScreenOptions,
          sceneStyle: { backgroundColor: '#FFFFFF' },
        }}
      >
        <Tab.Screen name="Hub" component={OwnerHubScreen} options={{ title: 'Início' }} />
        <Tab.Screen name="Orders" component={OrdersScreen} options={{ title: 'Pedidos' }} />
        <Tab.Screen name="Kitchen" component={GuardedKitchen} options={{ title: 'Cozinha' }} />
        {serviceFeatures.tableManagement ? (
          <Tab.Screen name="Tables" component={JourneyTables} options={{ title: 'Mesas' }} />
        ) : null}
        <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Config' }} />
      </Tab.Navigator>
    </>
  );
}

/** Quem já é dono cadastra outro restaurante sem sair do app; o novo vira o restaurante em uso. */
function CreateAnotherRestaurantScreen({ navigation }: { navigation: { goBack: () => void } }) {
  const { reloadRestaurants, switchRestaurant } = useRestaurantRole();
  return (
    <CreateRestaurantScreen
      onCancel={() => navigation.goBack()}
      onCreated={async (newRestaurantId) => {
        await reloadRestaurants();
        if (newRestaurantId) await switchRestaurant(newRestaurantId);
        else navigation.goBack();
      }}
    />
  );
}

function MainStack() {
  return (
    <Stack.Navigator
      id="restaurant-main-stack"
      initialRouteName="Tabs"
      screenOptions={{
        ...defaultScreenOptions,
        headerShown: false,
        cardStyle: { backgroundColor: '#FFFFFF' },
      }}
    >
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen name="Menu" component={GuardedMenu} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Reservations" component={JourneyReservations} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Staff" component={GuardedStaff} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Tips" component={GuardedTips} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Financial" component={GuardedFinancial} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Reports" component={GuardedReports} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Promotions" component={GuardedPromotions} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Loyalty" component={GuardedLoyalty} options={scaleFadeScreenOptions} />
      <Stack.Screen name="RoleDashboard" component={RoleDashboardScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Waiter" component={JourneyWaiter} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Maitre" component={JourneyMaitre} options={scaleFadeScreenOptions} />
      <Stack.Screen name="BarKDS" component={GuardedBarKDS} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Expedition" component={GuardedExpedition} options={scaleFadeScreenOptions} />
      <Stack.Screen name="QRGenerator" component={GuardedQRGenerator} options={scaleFadeScreenOptions} />
      <Stack.Screen name="QRBatch" component={GuardedQRBatch} options={scaleFadeScreenOptions} />
      <Stack.Screen name="OrderPayment" component={OrderPaymentScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="ServiceConfig" component={GuardedServiceConfig} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Waitlist" component={JourneyWaitlist} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Calls" component={JourneyCalls} options={scaleFadeScreenOptions} />
      <Stack.Screen name="CapacityRequests" component={JourneyCapacityRequests} options={scaleFadeScreenOptions} />
      <Stack.Screen name="CasualDining" component={CasualDiningScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="FineDining" component={FineDiningScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="QuickService" component={GuardedQuickService} options={scaleFadeScreenOptions} />
      <Stack.Screen name="QuickOrders" component={GuardedQuickOrders} options={scaleFadeScreenOptions} />
      <Stack.Screen name="RestaurantProfile" component={GuardedRestaurantProfile} options={scaleFadeScreenOptions} />
      <Stack.Screen name="UserAccount" component={UserAccountScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="RestaurantSelector" component={RestaurantSelectorScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="CreateRestaurant" component={CreateAnotherRestaurantScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BusinessHours" component={GuardedBusinessHours} options={scaleFadeScreenOptions} />
      <Stack.Screen name="NotificationSettings" component={GuardedNotificationSettings} options={scaleFadeScreenOptions} />
      <Stack.Screen name="PaymentSettings" component={GuardedPaymentSettings} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Customers" component={GuardedCustomers} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Shifts" component={GuardedShifts} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Integrations" component={GuardedIntegrations} options={scaleFadeScreenOptions} />
      <Stack.Screen name="ConfigExperience" component={GuardedConfigExperience} options={scaleFadeScreenOptions} />
      <Stack.Screen name="ConfigFloor" component={GuardedConfigFloor} options={scaleFadeScreenOptions} />
      <Stack.Screen name="ConfigKitchen" component={GuardedConfigKitchen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="ConfigPayments" component={GuardedConfigPayments} options={scaleFadeScreenOptions} />
      <Stack.Screen name="PaymentAccount" component={GuardedPaymentAccount} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Plan" component={GuardedPlan} options={scaleFadeScreenOptions} />
      <Stack.Screen name="Audit" component={GuardedAudit} options={scaleFadeScreenOptions} />
      <Stack.Screen name="ConfigMarketplace" component={GuardedConfigMarketplace} options={scaleFadeScreenOptions} />
      <Stack.Screen name="FiscalSetup" component={GuardedFiscalSetup} options={scaleFadeScreenOptions} />
      <Stack.Screen name="FiscalDocuments" component={GuardedFiscalDocuments} options={scaleFadeScreenOptions} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={scaleFadeScreenOptions} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} options={scaleFadeScreenOptions} />
    </Stack.Navigator>
  );
}

function AuthenticatedGate() {
  const { serverRole, roleLoading, reloadRole, reloadRestaurants } = useRestaurantRole();
  const [roleIntent, setRoleIntentState] = useState<RoleIntent | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    async function loadIntent() {
      try {
        const { user } = await getOptionalSupabaseSessionUser();
        if (!user) {
          if (!cancelled) setRoleIntentState(null);
          return;
        }
        const intent = await getRoleIntent(user.id);
        if (!cancelled) setRoleIntentState(intent);
      } catch (error) {
        logger.warn('Failed to load role intent:', error);
        if (!cancelled) setRoleIntentState(null);
      }
    }

    void loadIntent();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelectIntent = useCallback(async (intent: RoleIntent) => {
    const { user } = await getOptionalSupabaseSessionUser();
    if (!user) return;
    await setRoleIntent(user.id, intent);
    setRoleIntentState(intent);
  }, []);

  const handleChangeRole = useCallback(async () => {
    const { user } = await getOptionalSupabaseSessionUser();
    if (!user) return;
    await clearRoleIntent(user.id);
    setRoleIntentState(null);
  }, []);

  const handleRefreshAccess = useCallback(async () => {
    // Quem foi convidado pelo e-mail confirmado entra aqui, sem digitar nada.
    await supabaseApiAdapter.claimMyStaffInvites().catch(() => 0);
    return reloadRole();
  }, [reloadRole]);

  const handleAcceptInvite = useCallback(async (code: string) => {
    await supabaseApiAdapter.acceptStaffInvite(code);
    const linked = await reloadRole();
    await reloadRestaurants();
    return linked;
  }, [reloadRole, reloadRestaurants]);

  if (roleLoading || roleIntent === undefined) {
    return <BootFallback />;
  }

  // Already linked to a restaurant — full app access
  if (serverRole) {
    return (
<MainStack key="restaurant-main" />
    );
  }

  // Owner intent without a restaurant yet — create establishment + owner role
  if (roleIntent === 'owner') {
    return (
      <CreateRestaurantScreen
        onCreated={async () => {
          await reloadRole();
          await reloadRestaurants();
        }}
      />
    );
  }

  // Staff intent without a linked role — wait for owner to grant access
  if (roleIntent === 'staff') {
    return (
      <WaitingAccessScreen
        onRefresh={handleRefreshAccess}
        onAcceptInvite={handleAcceptInvite}
        onChangeRole={handleChangeRole}
      />
    );
  }

  // First authenticated session without a choice yet
  return <PostSignupRoleScreen onSelect={handleSelectIntent} />;
}

function AuthenticatedRoot() {
  return (
    <RestaurantRoleProvider>
      <StaffPushBridge />
      <StaffInviteBridge />
      <AuthenticatedGate />
    </RestaurantRoleProvider>
  );
}

export default function Navigation() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [requiresConsent, setRequiresConsent] = useState(false);
  const [consentVersions, setConsentVersions] = useState<{
    currentTermsVersion: string;
    currentPrivacyVersion: string;
  } | null>(null);
  const { isInMaintenance, message: maintenanceMessage, estimatedEnd, clearMaintenance } = useMaintenanceCheck();

  async function checkAuth() {
    try {
      const user = await authService.restoreSession();
      setIsAuthenticated(!!user);
      // LGPD: Termos/Política mudaram de versão desde o último aceite -> reaceite antes de seguir.
      if (user) {
        const pending = await supabaseAuthAdapter.pendingLegalVersions(LEGAL_VERSIONS).catch(() => null);
        if (pending) {
          setConsentVersions(pending);
          setRequiresConsent(true);
        }
      }
    } catch (error) {
      logger.error('Auth check failed:', error);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore persisted auth on boot
    checkAuth();
    const unsubscribe = authService.onAuthStateChange(setIsAuthenticated);
    const unsubscribeConsent = onConsentRequired((data) => {
      // F14: quem está no turno não é bloqueado no meio do serviço; as chamadas pendentes falham e o aceite vem no próximo login.
      if (isOperationalRole(getCurrentServerRole())) { ApiService.rejectConsentQueue(); return; }
      setConsentVersions(data);
      setRequiresConsent(true);
    });
    return () => {
      unsubscribe?.();
      unsubscribeConsent();
    };
  }, []);

  const handleNavigationError = (error: Error, errorInfo: React.ErrorInfo) => {
    logger.error('Navigation error:', { error: error.message, stack: error.stack });
    captureException(error, { extra: { componentStack: errorInfo.componentStack } });
  };

  if (isLoading) return <BootFallback />;

  if (requiresConsent && consentVersions) {
    return (
      <ReConsentScreen
        termsVersion={consentVersions.currentTermsVersion}
        privacyVersion={consentVersions.currentPrivacyVersion}
        onConsentAccepted={() => {
          setRequiresConsent(false);
          setConsentVersions(null);
          ApiService.resolveConsentQueue();
        }}
      />
    );
  }

  if (isInMaintenance) {
    return (
      <MaintenanceScreen
        message={maintenanceMessage}
        estimatedEnd={estimatedEnd}
        onMaintenanceOver={clearMaintenance}
      />
    );
  }

  return (
    <View style={styles.appSurface}>
      <ErrorBoundary onError={handleNavigationError}>
        {isAuthenticated ? <AuthenticatedRoot key="restaurant-main" /> : <AuthStack key="restaurant-auth" />}
      </ErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  appSurface: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});

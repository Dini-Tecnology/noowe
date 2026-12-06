import React, { useCallback, useEffect, useState } from 'react';
import { Animated, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from 'react-native-paper';
import { CheckCircle, DoorOpen, Pencil, Plus, QrCode, Receipt, Trash2, UserPlus, Users } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useColors } from '@okinawa/shared/contexts/ThemeContext';
import { supabaseApiAdapter } from '@okinawa/shared/services/supabase-api';
import { closeAccountMessage } from './shared/closeAccountMessage';
import { tableBillLines, tableCellA11yLabel } from './shared/tableBill';
import { waiterCanCloseBill } from './shared/waiterCloseBill';
import { useRestaurantRole } from '../../contexts/RestaurantRoleContext';
import { V2ConfirmDialog } from './shared/V2ConfirmDialog';
import { V2FormSheet } from './shared/V2FormSheet';
import { V2Shell } from './shared/V2Shell';
import { TableComandaDialog } from './shared/TableComandaDialog';
import { TableLayoutPanel } from './tables/TableLayoutPanel';
import { BillChargeModal } from './shared/BillChargeModal';
import { useRestaurantTables, type V2Table } from './shared/useRestaurantOperations';
import { userErrorMessage } from '@okinawa/shared/utils/user-error-message';
import { tableStatusLabel } from '@okinawa/shared/utils/status-label';
import { formatTableLabel } from './shared/tableLabel';
import { formatIdle } from './shared/idleTime';

type StatusKey = 'available' | 'occupied' | 'reserved' | 'cleaning' | 'blocked' | 'payment' | 'partial_payment';
type SeatingMode = 'seat' | 'checkin';

const STATUS_META: Record<StatusKey, { label: string; bg: string; color: string; border: string }> = {
  available: { label: tableStatusLabel('available').toUpperCase(), bg: '#EAF8F1', color: '#16A66A', border: '#B7E4CF' },
  occupied: { label: tableStatusLabel('occupied').toUpperCase(), bg: '#FFF0ED', color: '#FF4B2B', border: '#FEC8BC' },
  reserved: { label: tableStatusLabel('reserved').toUpperCase(), bg: '#FFF7E8', color: '#F59E0B', border: '#FED7AA' },
  cleaning: { label: tableStatusLabel('cleaning').toUpperCase(), bg: '#FEFCE8', color: '#A16207', border: '#FEF08A' },
  blocked: { label: tableStatusLabel('blocked').toUpperCase(), bg: '#F3F4F6', color: '#4B5563', border: '#D1D5DB' },
  payment: { label: tableStatusLabel('payment').toUpperCase(), bg: '#EAF7FF', color: '#0284C7', border: '#BAE6FD' },
  partial_payment: { label: tableStatusLabel('partial_payment').toUpperCase(), bg: '#EAF7FF', color: '#0284C7', border: '#BAE6FD' },
};

function statusMeta(status: string) {
  return STATUS_META[status as StatusKey] ?? STATUS_META.available;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export default function TablesScreen() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const navigation = useNavigation<any>();
  const { restaurantId, role, serverRole, serverRoles, setWaiterView } = useRestaurantRole();
  const canManage = serverRole === 'owner' || serverRole === 'manager';
  const isWaiterView = role === 'waiter';
  const [selected, setSelected] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editorTable, setEditorTable] = useState<V2Table | null | undefined>(undefined);
  const [deleteTable, setDeleteTable] = useState<V2Table | null>(null);
  const [seatingTable, setSeatingTable] = useState<{ table: V2Table; mode: SeatingMode } | null>(null);
  const [closeAccountTable, setCloseAccountTable] = useState<V2Table | null>(null);
  const [closeBalanceCents, setCloseBalanceCents] = useState<number | null>(null);
  const [chargeTable, setChargeTable] = useState<V2Table | null>(null);
  // Cobrar: Garçom (na visão dele), Maître, Gerente e Dono. A regra de verdade é do servidor.
  const canCharge = serverRoles.some((value) => value === 'owner' || value === 'manager' || value === 'maitre');
  const [closeReason, setCloseReason] = useState('');
  const [comandaTable, setComandaTable] = useState<V2Table | null>(null);
  const [tableNumber, setTableNumber] = useState('');
  const [seats, setSeats] = useState('2');
  const [section, setSection] = useState('Salão');
  const [guestName, setGuestName] = useState('');
  const [guestCount, setGuestCount] = useState('1');
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const { data: tables, loading, error, refresh } = useRestaurantTables();
  const selectedTable = tables.find((table) => table.id === selected);
  const gridColumns = width >= 900 ? 6 : width >= 600 ? 5 : width < 350 ? 2 : 3;
  const gridGap = 8;
  const cellSize = Math.floor((width - 40 - gridGap * (gridColumns - 1)) / gridColumns);

  const selectTable = useCallback((tableId: string) => {
    setSelected((current) => current === tableId ? null : tableId);
  }, []);

  const openSelectedTableCharge = useCallback(() => {
    if (!selectedTable) return;
    setWaiterView('waiter-table-charge');
    navigation.navigate('Hub', { tableNumber: selectedTable.label });
  }, [navigation, selectedTable, setWaiterView]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  const updateSelectedStatus = async (status: string) => {
    if (!selected) return;
    if (status === 'available' && selectedTable?.sessionId) {
      setActionError('Feche a conta antes de liberar esta mesa.');
      return;
    }
    setIsSubmitting(true);
    setActionError(null);
    try {
      await supabaseApiAdapter.updateTableStatus(selected, status);
      await refresh();
    } catch (err) {
      setActionError(userErrorMessage(err, 'Não foi possível alterar o status.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openSeating = (table: V2Table, mode: SeatingMode) => {
    setGuestName(table.reservationName || table.guestName || '');
    setGuestCount(String(table.reservationGuests || table.guests || Math.min(table.effectiveSeats, 2)));
    setFormError(null);
    setSeatingTable({ table, mode });
  };

  const closeSeating = () => {
    if (isSubmitting) return;
    setSeatingTable(null);
    setFormError(null);
  };

  const confirmSeating = async () => {
    if (!seatingTable) return;
    const cleanName = guestName.trim();
    const guests = Number(guestCount);
    if (!cleanName) {
      setFormError('Informe o nome do cliente ou responsável pela mesa.');
      return;
    }
    if (!Number.isInteger(guests) || guests < 1 || guests > seatingTable.table.effectiveSeats) {
      setFormError(`Informe entre 1 e ${seatingTable.table.effectiveSeats} pessoas para esta mesa.`);
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      if (seatingTable.mode === 'checkin' && seatingTable.table.reservationId) {
        await supabaseApiAdapter.checkInReservation(
          seatingTable.table.reservationId,
          seatingTable.table.id,
          cleanName,
          guests,
        );
      } else {
        await supabaseApiAdapter.openTableSession(seatingTable.table.id, cleanName, guests);
      }
      setSeatingTable(null);
      await refresh();
    } catch (err) {
      setFormError(userErrorMessage(err, 'Não foi possível sentar o cliente.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const askCloseAccount = (table: V2Table) => {
    setCloseBalanceCents(null);
    setCloseAccountTable(table);
    if (!table.sessionId) return;
    supabaseApiAdapter.getSessionBill(table.sessionId)
      .then((bill) => setCloseBalanceCents(bill.balanceCents))
      .catch(() => setCloseBalanceCents(null));
  };

  const confirmCloseAccount = async () => {
    if (!closeAccountTable?.sessionId) {
      setCloseAccountTable(null);
      setActionError('Esta mesa não possui uma sessão ativa para fechar.');
      return;
    }
    setIsSubmitting(true);
    setActionError(null);
    try {
      await supabaseApiAdapter.closeTableSession(closeAccountTable.sessionId, closeReason.trim());
      setCloseAccountTable(null);
      setCloseReason('');
      await refresh();
    } catch (err) {
      setCloseAccountTable(null);
      setActionError(userErrorMessage(err, 'Não foi possível fechar a conta.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditor = (table?: V2Table) => {
    setTableNumber(table?.label ?? '');
    setSeats(String(table?.seats ?? 2));
    setSection(table?.section === 'Salao' ? 'Salão' : table?.section ?? 'Salão');
    setFormError(null);
    setEditorTable(table ?? null);
  };

  const closeEditor = () => {
    if (isSubmitting) return;
    setEditorTable(undefined);
    setFormError(null);
  };

  const saveTable = async () => {
    if (!restaurantId) return;
    const cleanNumber = tableNumber.trim();
    const capacity = Number(seats);
    if (!cleanNumber) {
      setFormError('Informe o número ou nome da mesa.');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 50) {
      setFormError('Informe uma capacidade entre 1 e 50 pessoas.');
      return;
    }
    const duplicate = tables.some(
      (table) => table.label.toLocaleLowerCase('pt-BR') === cleanNumber.toLocaleLowerCase('pt-BR') && table.id !== editorTable?.id,
    );
    if (duplicate) {
      setFormError('Já existe uma mesa com esse número ou nome.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const payload = {
        table_number: cleanNumber,
        seats: capacity,
        section: section.trim() || 'Salão',
      };
      if (editorTable) {
        await supabaseApiAdapter.updateRestaurantTable(editorTable.id, payload);
      } else {
        await supabaseApiAdapter.createRestaurantTable(restaurantId, payload);
      }
      setEditorTable(undefined);
      await refresh();
    } catch (err) {
      setFormError(userErrorMessage(err, 'Não foi possível salvar a mesa.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const requestDelete = (table: V2Table) => {
    if (table.status !== 'available') {
      setActionError('Para excluir uma mesa, altere primeiro o status dela para Livre.');
      return;
    }
    setDeleteTable(table);
  };

  const confirmDelete = async () => {
    if (!deleteTable) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      await supabaseApiAdapter.deleteRestaurantTable(deleteTable.id);
      if (selected === deleteTable.id) setSelected(null);
      setDeleteTable(null);
      await refresh();
    } catch (err) {
      setDeleteTable(null);
      setActionError(userErrorMessage(err, 'Não foi possível excluir a mesa.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <V2Shell
        title="Mapa de Mesas"
        subtitle={isWaiterView ? 'Acompanhe e atenda as mesas em tempo real' : canManage ? 'Cadastre e organize o salão' : 'Acompanhe a ocupação em tempo real'}
        scroll={false}
        headerRight={!canManage || isWaiterView ? undefined : (
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel="Gerar QR Codes"
              onPress={() => navigation.navigate('QRBatch')}
              style={[styles.qrButton, { backgroundColor: `${colors.primary}15` }]}
            >
              <QrCode size={16} color={colors.primary} />
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>QR</Text>
            </Pressable>
            {canManage ? (
              <Pressable
                accessibilityLabel="Cadastrar mesa"
                onPress={() => openEditor()}
                style={[styles.addButton, { backgroundColor: colors.primary }]}
              >
                <Plus size={17} color="#FFF" />
                <Text style={styles.addButtonLabel}>Mesa</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          alwaysBounceVertical
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { void onRefresh(); }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          )}
        >
          <View style={styles.legend} accessibilityLabel="Legenda de status das mesas">
            <Legend meta={STATUS_META.available} label={tableStatusLabel('available')} />
            <Legend meta={STATUS_META.payment} label={tableStatusLabel('payment')} />
            <Legend meta={STATUS_META.occupied} label={tableStatusLabel('occupied')} />
            <Legend meta={STATUS_META.reserved} label={tableStatusLabel('reserved')} />
            <Legend meta={STATUS_META.cleaning} label={tableStatusLabel('cleaning')} />
            <Legend meta={STATUS_META.blocked} label="Bloqueada" />
          </View>

          {actionError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{actionError}</Text>
              <Pressable hitSlop={8} onPress={() => setActionError(null)}>
                <Text style={styles.errorDismiss}>Fechar</Text>
              </Pressable>
            </View>
          ) : null}

          {loading ? (
            <StateCard message="Carregando mesas…" />
          ) : error ? (
            <StateCard message={error} actionLabel="Tentar novamente" onAction={refresh} />
          ) : tables.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.emptyIcon, { backgroundColor: `${colors.primary}12` }]}>
                <Users size={30} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Monte o mapa do seu salão</Text>
              <Text style={[styles.emptyDescription, { color: colors.foregroundSecondary }]}>
                {canManage
                  ? 'Cadastre as mesas com capacidade e setor para começar a operação.'
                  : 'Nenhuma mesa foi cadastrada para este restaurante.'}
              </Text>
              {canManage ? (
                <Pressable style={[styles.emptyCta, { backgroundColor: colors.primary }]} onPress={() => openEditor()}>
                  <Plus size={17} color="#FFF" />
                  <Text style={styles.emptyCtaLabel}>Cadastrar primeira mesa</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={[styles.grid, { gap: gridGap }]}>
            {tables.map((table) => (
              <TableCell
                key={table.id}
                table={table}
                size={cellSize}
                isSelected={selected === table.id}
                onSelect={selectTable}
              />
            ))}
          </View>

          {selectedTable ? (
            <View style={[styles.detail, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.detailHeader}>
                <View style={styles.detailIdentity}>
                  <Text style={[styles.detailTitle, { color: colors.foreground }]}>{formatTableLabel(selectedTable.label)}</Text>
                  <Text numberOfLines={1} style={[styles.detailGuest, { color: colors.foregroundSecondary }]}>
                    {selectedTable.guestName || (selectedTable.status === 'available' ? 'Mesa livre' : selectedTable.section)}
                  </Text>
                </View>
                <View style={[styles.detailStatusChip, { backgroundColor: statusMeta(selectedTable.status).bg }]}>
                  <Text style={[styles.detailStatusText, { color: statusMeta(selectedTable.status).color }]}>
                    {tableStatusLabel(selectedTable.status)}
                  </Text>
                </View>
                {canManage && !isWaiterView ? (
                  <View style={styles.detailActions}>
                    <Pressable
                      accessibilityLabel="Editar mesa"
                      onPress={() => openEditor(selectedTable)}
                      style={[styles.iconAction, { backgroundColor: colors.backgroundSecondary }]}
                    >
                      <Pencil size={15} color={colors.foregroundSecondary} />
                    </Pressable>
                    <Pressable
                      accessibilityLabel="Excluir mesa"
                      onPress={() => requestDelete(selectedTable)}
                      style={[styles.iconAction, { backgroundColor: '#FEF2F2' }]}
                    >
                      <Trash2 size={15} color="#EF4444" />
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {isWaiterView ? (
                <>
                  <View style={styles.waiterDetailSummary}>
                    <View style={[styles.waiterSummaryCard, { borderColor: colors.border }]}>
                      <Text style={styles.waiterSummarySeats}>{selectedTable.seats}</Text>
                      <Text style={[styles.waiterSummaryLabel, { color: colors.foregroundSecondary }]}>Lugares</Text>
                    </View>
                    {selectedTable.spentHidden ? null : (
                      <View style={[styles.waiterSummaryCard, { borderColor: colors.border }]}>
                        <Text style={styles.waiterSummaryTotal}>{formatCurrency(selectedTable.totalSpent)}</Text>
                        <Text style={[styles.waiterSummaryLabel, { color: colors.foregroundSecondary }]}>
                          {selectedTable.remainingCents != null ? `Consumo · Falta ${formatCurrency(selectedTable.remainingCents / 100)}` : 'Conta'}
                        </Text>
                      </View>
                    )}
                  </View>
                  {(selectedTable.status === 'occupied' || selectedTable.status === 'payment') && selectedTable.sessionId ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Lançar pedido na mesa ${selectedTable.label}`}
                      onPress={() => setComandaTable(selectedTable)}
                      style={({ pressed }) => [styles.waiterCloseBillButton, pressed && styles.primaryPressed]}
                    >
                      <Text style={styles.waiterCloseBillText}>Lançar pedido</Text>
                    </Pressable>
                  ) : null}
                  {waiterCanCloseBill(selectedTable) ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Fechar conta da mesa ${selectedTable.label}`}
                      onPress={openSelectedTableCharge}
                      style={({ pressed }) => [styles.waiterCloseBillButton, pressed && styles.primaryPressed]}
                    >
                      <Text style={styles.waiterCloseBillText}>Fechar conta</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : (
                <>
                  <View style={styles.detailSummary}>
                    <View style={[styles.currentStatus, { backgroundColor: statusMeta(selectedTable.status).bg }]}>
                      <View style={[styles.currentStatusDot, { backgroundColor: statusMeta(selectedTable.status).color }]} />
                      <View>
                        <Text style={[styles.summaryLabel, { color: colors.foregroundSecondary }]}>Status atual</Text>
                        <Text style={[styles.currentStatusText, { color: statusMeta(selectedTable.status).color }]}>{tableStatusLabel(selectedTable.status)}</Text>
                      </View>
                    </View>
                    <View style={[styles.summaryItem, { borderColor: colors.border }]}>
                      <Text style={[styles.summaryLabel, { color: colors.foregroundSecondary }]}>Pessoas</Text>
                      <Text style={[styles.summaryValue, { color: colors.foreground }]}>
                        {selectedTable.guests || (selectedTable.status === 'available' ? 0 : selectedTable.reservationGuests)}
                      </Text>
                    </View>
                    {selectedTable.spentHidden ? (
                      selectedTable.partialPayment ? (
                        <View style={[styles.summaryItem, { borderColor: colors.border }]}>
                          <Text style={[styles.summaryLabel, { color: colors.foregroundSecondary }]}>Conta</Text>
                          <Text style={[styles.summaryValue, { color: colors.foreground }]}>Pagamento parcial</Text>
                        </View>
                      ) : null
                    ) : (
                      <View style={[styles.summaryItem, { borderColor: colors.border }]}>
                        <Text style={[styles.summaryLabel, { color: colors.foregroundSecondary }]}>Conta</Text>
                        {selectedTable.sessionId && tableBillLines(selectedTable).length ? tableBillLines(selectedTable).map((line) => (
                          <Text key={line} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.summaryValue, { color: colors.foreground }]}>{line}</Text>
                        )) : <Text style={[styles.summaryValue, { color: colors.foreground }]}>—</Text>}
                      </View>
                    )}
                  </View>

                  {selectedTable.status === 'available' && !selectedTable.mergedIntoId ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Sentar cliente na mesa ${selectedTable.label}`}
                      onPress={() => openSeating(selectedTable, 'seat')}
                      style={({ pressed }) => [styles.primaryOperationButton, { backgroundColor: colors.primary }, pressed && styles.primaryPressed]}
                    >
                      <UserPlus size={17} color="#FFF" />
                      <Text style={styles.primaryOperationText}>Sentar cliente</Text>
                    </Pressable>
                  ) : null}

                  {selectedTable.status === 'reserved' && !selectedTable.mergedIntoId ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Fazer check-in na mesa ${selectedTable.label}`}
                      onPress={() => openSeating(selectedTable, 'checkin')}
                      style={({ pressed }) => [styles.primaryOperationButton, { backgroundColor: '#16A66A' }, pressed && styles.primaryPressed]}
                    >
                      <CheckCircle size={17} color="#FFF" />
                      <Text style={styles.primaryOperationText}>Fazer check-in</Text>
                    </Pressable>
                  ) : null}

                  {(selectedTable.status === 'occupied' || selectedTable.status === 'payment') && selectedTable.sessionId ? (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Ver comanda por pessoa da mesa ${selectedTable.label}`}
                        onPress={() => setComandaTable(selectedTable)}
                        style={({ pressed }) => [styles.primaryOperationButton, { backgroundColor: colors.backgroundSecondary, marginBottom: 10 }, pressed && styles.primaryPressed]}
                      >
                        <Users size={17} color={colors.foreground} />
                        <Text style={[styles.primaryOperationText, { color: colors.foreground }]}>Ver comanda por pessoa</Text>
                      </Pressable>
                      {canCharge ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Cobrar a mesa ${selectedTable.label}`}
                          onPress={() => setChargeTable(selectedTable)}
                          style={({ pressed }) => [styles.primaryOperationButton, { backgroundColor: colors.primary }, pressed && styles.primaryPressed]}
                        >
                          <Receipt size={17} color="#FFF" />
                          <Text style={styles.primaryOperationText}>Cobrar</Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Encerrar a comanda da mesa ${selectedTable.label}`}
                        onPress={() => askCloseAccount(selectedTable)}
                        style={({ pressed }) => [styles.primaryOperationButton, { backgroundColor: '#0284C7' }, pressed && styles.primaryPressed]}
                      >
                        <Receipt size={17} color="#FFF" />
                        <Text style={styles.primaryOperationText}>Encerrar comanda</Text>
                      </Pressable>
                    </>
                  ) : null}

                  {selectedTable.status === 'cleaning' && !selectedTable.sessionId ? (
                    <Pressable
                      disabled={isSubmitting}
                      accessibilityRole="button"
                      accessibilityLabel={`Liberar mesa ${selectedTable.label}`}
                      onPress={() => void updateSelectedStatus('available')}
                      style={({ pressed }) => [styles.primaryOperationButton, { backgroundColor: '#16A66A' }, pressed && styles.primaryPressed]}
                    >
                      <DoorOpen size={17} color="#FFF" />
                      <Text style={styles.primaryOperationText}>Liberar mesa</Text>
                    </Pressable>
                  ) : null}

                  {!isWaiterView ? (
                    <TableLayoutPanel table={selectedTable} tables={tables} onChanged={refresh} onError={setActionError} />
                  ) : null}

                  <Text style={[styles.actionLabel, { color: colors.foregroundSecondary }]}>ALTERAR STATUS</Text>
                  <View style={styles.statusActions}>
                    {(['available', 'reserved', 'cleaning', 'blocked'] as StatusKey[]).map((status) => {
                      const meta = STATUS_META[status];
                      const active = selectedTable.status === status;
                      const disabled = isSubmitting || Boolean(selectedTable.sessionId) || Boolean(selectedTable.mergedIntoId);
                      return (
                        <Pressable
                          key={status}
                          disabled={disabled}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active, disabled }}
                          accessibilityLabel={`Alterar status para ${meta.label.toLowerCase()}`}
                          style={[styles.statusButton, disabled && styles.disabledButton, { borderColor: active ? meta.color : colors.border, backgroundColor: active ? meta.bg : 'transparent' }]}
                          onPress={() => void updateSelectedStatus(status)}
                        >
                          <View style={[styles.statusButtonDot, { backgroundColor: meta.color }]} />
                          <Text style={{ color: active ? meta.color : colors.foreground, fontWeight: '700', fontSize: 12 }}>{tableStatusLabel(status)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Gerar QR Code da mesa ${selectedTable.label}`}
                    style={({ pressed }) => [styles.generateButton, { backgroundColor: colors.primary }, pressed && styles.primaryPressed]}
                    onPress={() => navigation.navigate('QRGenerator', { tableId: selectedTable.id })}
                  >
                    <QrCode size={17} color="#FFF" />
                    <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 15 }}>Gerar QR Code</Text>
                  </Pressable>
                </>
              )}
            </View>
          ) : null}
        </ScrollView>
      </V2Shell>

      <V2FormSheet
        visible={seatingTable !== null}
        title={seatingTable?.mode === 'checkin' ? 'Check-in da reserva' : 'Sentar cliente'}
        subtitle={seatingTable ? `${formatTableLabel(seatingTable.table.label)} · até ${seatingTable.table.seats} pessoas` : undefined}
        saveLabel={seatingTable?.mode === 'checkin' ? 'Confirmar check-in' : 'Sentar na mesa'}
        saving={isSubmitting}
        onClose={closeSeating}
        onSave={() => void confirmSeating()}
      >
        <Field label="Cliente ou responsável" required>
          <TextInput
            value={guestName}
            onChangeText={setGuestName}
            autoCapitalize="words"
            placeholder="Ex.: Maria Oliveira"
            placeholderTextColor={colors.foregroundMuted}
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
          />
        </Field>
        <Field label="Quantidade de pessoas" required>
          <TextInput
            value={guestCount}
            onChangeText={(value) => setGuestCount(value.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
            placeholder="2"
            placeholderTextColor={colors.foregroundMuted}
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
          />
        </Field>
        <View style={[styles.formTip, { backgroundColor: '#EAF8F1', borderColor: '#B7E4CF' }]}>
          <Text style={{ color: colors.foregroundSecondary, fontSize: 12, lineHeight: 18 }}>
            O nome e a quantidade ficarão visíveis na mesa durante todo o atendimento.
          </Text>
        </View>
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
      </V2FormSheet>

      <V2FormSheet
        visible={editorTable !== undefined}
        title={editorTable ? 'Editar mesa' : 'Nova mesa'}
        subtitle="Defina a identificação, capacidade e localização no salão"
        saveLabel={editorTable ? 'Salvar alterações' : 'Cadastrar mesa'}
        saving={isSubmitting}
        onClose={closeEditor}
        onSave={() => void saveTable()}
      >
        <Field label="Número ou nome" required>
          <TextInput
            value={tableNumber}
            onChangeText={setTableNumber}
            placeholder="Ex.: 12 ou Varanda 2"
            placeholderTextColor={colors.foregroundMuted}
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
          />
        </Field>
        <Field label="Capacidade" required>
          <TextInput
            value={seats}
            onChangeText={(value) => setSeats(value.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
            placeholder="2"
            placeholderTextColor={colors.foregroundMuted}
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
          />
        </Field>
        <Field label="Setor">
          <TextInput
            value={section}
            onChangeText={setSection}
            placeholder="Ex.: Salão, Varanda ou Área VIP"
            placeholderTextColor={colors.foregroundMuted}
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
          />
        </Field>
        <View style={[styles.formTip, { backgroundColor: `${colors.primary}10`, borderColor: `${colors.primary}30` }]}>
          <Text style={{ color: colors.foregroundSecondary, fontSize: 12, lineHeight: 18 }}>
            A mesa será cadastrada como Livre. Você poderá gerar o QR Code depois.
          </Text>
        </View>
        {formError ? <Text style={styles.formError}>{formError}</Text> : null}
      </V2FormSheet>

      <BillChargeModal
        tableSessionId={chargeTable?.sessionId ?? null}
        tableLabel={chargeTable ? `mesa ${chargeTable.label}` : ''}
        onClose={() => setChargeTable(null)}
        onCharged={refresh}
      />
      <V2ConfirmDialog
        visible={closeAccountTable !== null}
        title="Encerrar a comanda?"
        message={closeAccountMessage(closeAccountTable?.label ?? '', closeBalanceCents)}
        confirmLabel="Encerrar comanda"
        reasonLabel="Motivo (ex.: pagou na maquininha)"
        reason={closeReason}
        onReasonChange={setCloseReason}
        onCancel={() => { setCloseAccountTable(null); setCloseReason(''); }}
        onConfirm={() => void confirmCloseAccount()}
      />

      <V2ConfirmDialog
        visible={deleteTable !== null}
        title="Excluir mesa?"
        message={`A mesa “${deleteTable?.label ?? ''}” será removida do mapa. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        destructive
        onCancel={() => setDeleteTable(null)}
        onConfirm={() => void confirmDelete()}
      />

      <TableComandaDialog
        visible={comandaTable !== null}
        tableId={comandaTable?.id ?? null}
        tableLabel={comandaTable?.label ?? ''}
        onClose={() => setComandaTable(null)}
      />
    </>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
        {label}{required ? <Text style={{ color: colors.primary }}> *</Text> : null}
      </Text>
      {children}
    </View>
  );
}

function StateCard({ message, actionLabel, onAction }: { message: string; actionLabel?: string; onAction?: () => void }) {
  const colors = useColors();
  return (
    <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={{ color: colors.foregroundSecondary, textAlign: 'center' }}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} style={[styles.retryButton, { backgroundColor: colors.primary }]}>
          <Text style={{ color: '#FFF', fontWeight: '800' }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Legend({ meta, label }: { meta: (typeof STATUS_META)[StatusKey]; label: string }) {
  return (
    <View style={[styles.legendItem, { backgroundColor: meta.bg, borderColor: meta.border }]}>
      <View style={[styles.dot, { backgroundColor: meta.color }]} />
      <Text style={{ fontSize: 10, fontWeight: '700', color: meta.color }}>{label}</Text>
    </View>
  );
}

const TableCell = React.memo(function TableCell({
  table,
  size,
  isSelected,
  onSelect,
}: {
  table: V2Table;
  size: number;
  isSelected: boolean;
  onSelect: (tableId: string) => void;
}) {
  const colors = useColors();
  const meta = statusMeta(table.status);
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isSelected ? 1.05 : 1,
      useNativeDriver: true,
      speed: 18,
      bounciness: 6,
    }).start();
  }, [isSelected, scale]);

  return (
    <Pressable
      onPress={() => onSelect(table.id)}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={tableCellA11yLabel(table, meta.label)}
      style={({ pressed }) => [{ width: size, minHeight: Math.max(112, Math.min(size, 124)) }, pressed && styles.cellPressed]}
    >
      <Animated.View
        style={[
          styles.cell,
          {
            backgroundColor: isSelected ? `${colors.primary}08` : colors.card,
            borderColor: isSelected ? colors.primary : colors.border,
            borderWidth: isSelected ? 1.5 : 1,
            transform: [{ scale }],
          },
          isSelected && styles.cellSelectedShadow,
        ]}
      >
        <View style={styles.tableCellHeader}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.tableNumber, { color: colors.foreground }]}>{table.label}</Text>
          <View style={[styles.tableStatusChip, { backgroundColor: meta.bg }]}>
            <Text numberOfLines={1} style={[styles.tableStatusText, { color: meta.color }]}>{tableStatusLabel(table.status)}</Text>
          </View>
        </View>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.capacityText, { color: colors.foregroundSecondary }]}>
          {table.sessionId
            ? `${table.guests} ${table.guests === 1 ? 'pessoa' : 'pessoas'}`
            : table.reservationGuests > 0
              ? `${table.reservationGuests} ${table.reservationGuests === 1 ? 'pessoa' : 'pessoas'}`
              : table.mergedIntoId ? `unida à ${table.mergedIntoLabel}` : table.mergedChildren.length > 0 ? `${table.effectiveSeats} lugares · +${table.mergedChildren.map((child) => child.label).join(',')}` : `${table.seats} lugares`}
        </Text>
        {/* Uma informação por linha: juntas, encolhiam até ficar ilegíveis e cortavam o "Falta". */}
        {table.sessionId ? tableBillLines(table).map((line) => (
          <Text key={line} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} testID={`table-bill-${table.id}`}
            style={[styles.billLine, { color: colors.foregroundSecondary }]}>{line}</Text>
        )) : null}
        {table.guestName || !table.sessionId ? (
          <Text numberOfLines={1} style={[styles.tableGuest, { color: colors.foreground }]}>{table.guestName || ' '}</Text>
        ) : null}
        {table.originLabel ? (
          <Text numberOfLines={1} testID={`table-origin-${table.id}`} style={[styles.originChip, { color: colors.foregroundSecondary }]}>{table.originLabel}</Text>
        ) : null}
        {table.idleMinutes != null ? (
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} testID={`table-idle-${table.id}`} style={styles.idleBadge}>Parada há {formatIdle(table.idleMinutes)}</Text>
        ) : null}
      </Animated.View>
    </Pressable>
  );
});


const styles = StyleSheet.create({
  originChip: { fontSize: 10, fontWeight: '700', marginTop: 1 },
  idleBadge: { fontSize: 10, fontWeight: '800', color: '#B45309', marginTop: 1 },
  scrollContent: { paddingBottom: 24 },
  headerActions: { flexDirection: 'row', gap: 8 },
  qrButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 13 },
  addButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, borderRadius: 13 },
  addButtonLabel: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cellPressed: { opacity: 0.86 },
  cell: { flexGrow: 1, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 12, overflow: 'hidden' },
  cellSelectedShadow: { shadowColor: '#7C2D12', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 7, elevation: 4 },
  tableCellHeader: { minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  tableNumber: { flexShrink: 1, fontSize: 18, lineHeight: 22, fontWeight: '900', letterSpacing: -0.4 },
  tableStatusChip: { maxWidth: '68%', minHeight: 20, borderRadius: 999, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  tableStatusText: { fontSize: 8, fontWeight: '800' },
  capacityText: { fontSize: 10, fontWeight: '500', marginTop: 14 },
  billLine: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  tableGuest: { fontSize: 11, fontWeight: '700', marginTop: 3 },
  detail: { marginTop: 14, padding: 16, borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  detailAccent: { position: 'absolute', top: 0, left: 0, bottom: 0, width: 4 },
  detailHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  detailIdentity: { flex: 1 },
  detailEyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 0.9 },
  detailTitle: { fontWeight: '900', fontSize: 22, marginTop: 1, letterSpacing: -0.3 },
  detailGuest: { fontSize: 12, marginTop: 4 },
  detailStatusChip: { minHeight: 24, borderRadius: 999, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  detailStatusText: { fontSize: 9, fontWeight: '800' },
  detailActions: { flexDirection: 'row', gap: 7 },
  iconAction: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  detailSummary: { flexDirection: 'row', gap: 7, marginTop: 14 },
  currentStatus: { flex: 1.35, minHeight: 54, borderRadius: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  currentStatusDot: { width: 8, height: 8, borderRadius: 4 },
  currentStatusText: { fontSize: 13, fontWeight: '800', marginTop: 1 },
  summaryItem: { flex: 1, minWidth: 0, minHeight: 54, borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, justifyContent: 'center' },
  summaryLabel: { fontSize: 9, fontWeight: '700' },
  summaryValue: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  waiterDetailSummary: { flexDirection: 'row', gap: 8, marginTop: 18 },
  waiterSummaryCard: { flex: 1, minHeight: 76, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, justifyContent: 'center' },
  waiterSummarySeats: { alignSelf: 'flex-start', color: '#0284C7', backgroundColor: '#E0F2FE', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: '900', overflow: 'hidden' },
  waiterSummaryTotal: { alignSelf: 'flex-start', color: '#FF4B2B', backgroundColor: '#FFF1ED', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: '900', overflow: 'hidden' },
  waiterSummaryLabel: { fontSize: 11, marginTop: 9 },
  waiterCloseBillButton: { alignSelf: 'flex-start', minWidth: 140, minHeight: 42, marginTop: 16, borderRadius: 999, paddingHorizontal: 20, backgroundColor: '#0EA5E9', alignItems: 'center', justifyContent: 'center' },
  waiterCloseBillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  actionLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8, marginTop: 16, marginBottom: 8 },
  statusActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusButton: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },
  disabledButton: { opacity: 0.42 },
  statusButtonDot: { width: 7, height: 7, borderRadius: 3.5 },
  primaryOperationButton: { minHeight: 48, marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14 },
  primaryOperationText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
  generateButton: { marginTop: 14, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14 },
  primaryPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  stateCard: { borderWidth: 1, borderRadius: 16, padding: 20, marginBottom: 12, alignItems: 'center', gap: 10 },
  retryButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 },
  emptyCard: { borderWidth: 1, borderRadius: 20, padding: 28, alignItems: 'center', marginBottom: 18 },
  emptyIcon: { width: 58, height: 58, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '800', marginTop: 15 },
  emptyDescription: { fontSize: 13, lineHeight: 19, textAlign: 'center', maxWidth: 280, marginTop: 6 },
  emptyCta: { minHeight: 46, borderRadius: 14, paddingHorizontal: 18, marginTop: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  emptyCtaLabel: { color: '#FFF', fontWeight: '800' },
  errorBanner: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  errorText: { color: '#B91C1C', fontSize: 12, lineHeight: 17, flex: 1 },
  errorDismiss: { color: '#B91C1C', fontSize: 12, fontWeight: '800' },
  field: { marginBottom: 18 },
  fieldLabel: { fontSize: 13, fontWeight: '800', marginBottom: 8 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 15, paddingHorizontal: 14, fontSize: 15 },
  formTip: { borderWidth: 1, borderRadius: 14, padding: 13 },
  formError: { color: '#DC2626', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 12, fontSize: 13, marginTop: 14 },
});

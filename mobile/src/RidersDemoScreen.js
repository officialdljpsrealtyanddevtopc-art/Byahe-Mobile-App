import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, FlatList, TouchableOpacity, TextInput, Modal, ActivityIndicator, ScrollView } from 'react-native';
import { UserPlus, Trash2, Star, Phone, Bike, Hash, X, Plus, Info } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { getRiders, createRider, deleteRider } from './api';

const COLORS = {
  primary: '#f3a304',
  secondary: '#584630',
  background: '#FFFFFF',
  surface: '#FFF8EB',
  text: '#584630',
  textSecondary: '#787878',
  border: '#9e9e9e',
  error: '#EF4444',
  success: '#10B981',
  warning: '#a57105',
};

export default function RidersDemoScreen() {
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  
  // Form State
  const [form, setForm] = useState({
    name: '',
    phone: '',
    motorcycleModel: '',
    plateNumber: '',
    rating: '5.0',
    totalTrips: '100'
  });

  const fetchRiders = async () => {
    try {
      const data = await getRiders();
      setRiders(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRiders();
  }, []);

  const handleAddRider = async () => {
    if (!form.name || !form.phone || !form.motorcycleModel || !form.plateNumber) {
      Toast.show({ type: 'error', text1: 'Required Fields', text2: 'Please fill in all details' });
      return;
    }

    try {
      await createRider({
        ...form,
        rating: parseFloat(form.rating),
        totalTrips: parseInt(form.totalTrips)
      });
      Toast.show({ type: 'success', text1: 'Rider Added', text2: `${form.name} is now in the pool` });
      setModalVisible(false);
      setForm({ name: '', phone: '', motorcycleModel: '', plateNumber: '', rating: '5.0', totalTrips: '100' });
      fetchRiders();
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Failed to add rider', text2: e.message });
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteRider(id);
      Toast.show({ type: 'info', text1: 'Rider Deleted' });
      fetchRiders();
    } catch (e) {
      Toast.show({ type: 'error', text1: 'Delete failed', text2: e.message });
    }
  };

  const renderRider = ({ item }) => (
    <View style={styles.riderCard}>
      <View style={[styles.avatar, { backgroundColor: item.avatarColor || COLORS.primary }]}>
        <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
      </View>
      <View style={styles.riderInfo}>
        <Text style={styles.riderName}>{item.name}</Text>
        <Text style={styles.riderMotor}>{item.motorcycleModel}</Text>
        <Text style={styles.riderPlate}>{item.plateNumber}</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Star size={12} color={COLORS.warning} fill={COLORS.warning} />
            <Text style={styles.statText}>{item.rating}</Text>
          </View>
          <View style={styles.stat}>
            <Bike size={12} color={COLORS.textSecondary} />
            <Text style={styles.statText}>{item.totalTrips} trips</Text>
          </View>
        </View>
      </View>
      <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.deleteBtn}>
        <Trash2 size={20} color={COLORS.error} />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Demo Riders</Text>
          <Text style={styles.subtitle}>Manage presenting rider pool</Text>
        </View>
        <TouchableOpacity style={styles.addFab} onPress={() => setModalVisible(true)}>
          <Plus color="#FFF" size={24} />
        </TouchableOpacity>
      </View>

      <View style={styles.infoBanner}>
        <Info size={16} color={COLORS.primary} />
        <Text style={styles.infoText}>These riders appear randomly when booking.</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} style={styles.loader} />
      ) : (
        <FlatList
          data={riders}
          renderItem={renderRider}
          keyExtractor={item => item.id.toString()}
          contentContainerStyle={styles.list}
        />
      )}

      {/* Add Rider Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Demo Rider</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput 
                  style={styles.input} 
                  value={form.name} 
                  onChangeText={t => setForm({...form, name: t})} 
                  placeholder="e.g. Juan Dela Cruz"
                  placeholderTextColor={COLORS.textSecondary}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Phone Number</Text>
                <TextInput 
                  style={styles.input} 
                  value={form.phone} 
                  onChangeText={t => setForm({...form, phone: t})} 
                  placeholder="0917XXXXXXX"
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="phone-pad"
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Motorcycle</Text>
                  <TextInput 
                    style={styles.input} 
                    value={form.motorcycleModel} 
                    onChangeText={t => setForm({...form, motorcycleModel: t})} 
                    placeholder="Honda Click"
                    placeholderTextColor={COLORS.textSecondary}
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Plate No.</Text>
                  <TextInput 
                    style={styles.input} 
                    value={form.plateNumber} 
                    onChangeText={t => setForm({...form, plateNumber: t})} 
                    placeholder="ABC-1234"
                    placeholderTextColor={COLORS.textSecondary}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Rating</Text>
                  <TextInput 
                    style={styles.input} 
                    value={form.rating} 
                    onChangeText={t => setForm({...form, rating: t})} 
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="numeric"
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Total Trips</Text>
                  <TextInput 
                    style={styles.input} 
                    value={form.totalTrips} 
                    onChangeText={t => setForm({...form, totalTrips: t})} 
                    placeholderTextColor={COLORS.textSecondary}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <TouchableOpacity style={styles.submitBtn} onPress={handleAddRider}>
                <Text style={styles.submitText}>Save Rider</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingTop: 40 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary },
  addFab: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', elevation: 4, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  infoBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 24, padding: 12, backgroundColor: '#FFF8EB', borderRadius: 12, marginBottom: 16, borderWidth: 1, borderColor: '#f3a304' },
  infoText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  loader: { marginTop: 40 },
  list: { padding: 16 },
  riderCard: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: COLORS.surface, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  avatar: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFF', fontSize: 20, fontWeight: '800' },
  riderInfo: { flex: 1, marginLeft: 16 },
  riderName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  riderMotor: { fontSize: 13, color: COLORS.textSecondary },
  riderPlate: { fontSize: 11, fontWeight: '600', color: COLORS.primary, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 6 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  deleteBtn: { padding: 8 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  form: { gap: 16 },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8, textTransform: 'uppercase' },
  input: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: COLORS.border, fontSize: 15, color: COLORS.text },
  row: { flexDirection: 'row', gap: 12 },
  submitBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 8 },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '800' }
});

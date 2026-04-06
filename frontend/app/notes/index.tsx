// app/notes/index.tsx - Pantalla principal de notas
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { router } from "expo-router";
import { useAuth } from "../../context/AuthContext";
import { notesAPI } from "../../services/api";
import {
  initLocalDb,
  getAllLocal,
  saveLocal,
  updateLocal,
  deleteLocal,
  replaceAllWithServer,
  LocalNote,
} from "../../services/localDb";
import { startNetworkListener, isOnline } from "../../services/syncService";

type AnyNote = {
  localId: number;
  serverId: number | null;
  title: string;
  content: string;
  isSynced: boolean;
  updatedAt: string;
};

function fromLocal(n: LocalNote): AnyNote {
  return {
    localId: n.id,
    serverId: n.server_id,
    title: n.title,
    content: n.content,
    isSynced: n.is_synced === 1,
    updatedAt: n.updated_at,
  };
}

export default function NotesScreen() {
  const { user, logout } = useAuth();

  const [notes, setNotes] = useState<AnyNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [modalVisible, setModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState<AnyNote | null>(null);
  const [titleInput, setTitleInput] = useState("");
  const [contentInput, setContentInput] = useState("");
  const [saving, setSaving] = useState(false);

  const filteredNotes = notes.filter(
    (note) =>
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Si hay conexión trae del servidor y reemplaza local, si no lee solo de local
  const loadNotes = useCallback(async () => {
    try {
      await initLocalDb();
      const connected = await isOnline();

      if (connected) {
        const response = await notesAPI.getAll();
        await replaceAllWithServer(response.data);
      }

      const local = await getAllLocal();
      setNotes(local.map(fromLocal));
    } catch (e) {
      try {
        const local = await getAllLocal();
        setNotes(local.map(fromLocal));
      } catch (e2) {
        console.warn("Error cargando notas:", e2);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();

    const unsubNet = NetInfo.addEventListener((state) => {
      setOnline(!!(state.isConnected && state.isInternetReachable));
    });

    startNetworkListener(() => loadNotes());

    return () => unsubNet();
  }, [loadNotes]);

  const openCreate = () => {
    setEditingNote(null);
    setTitleInput("");
    setContentInput("");
    setModalVisible(true);
  };

  const openEdit = (note: AnyNote) => {
    setEditingNote(note);
    setTitleInput(note.title);
    setContentInput(note.content);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingNote(null);
  };

  const handleSave = async () => {
    if (!titleInput.trim()) {
      Alert.alert("Título requerido", "La nota necesita un título.");
      return;
    }

    setSaving(true);
    const connected = await isOnline();

    try {
      if (editingNote) {
        if (connected && editingNote.serverId) {
          await notesAPI.update(editingNote.serverId, {
            title: titleInput.trim(),
            content: contentInput.trim(),
          });
          await loadNotes();
        } else {
          await updateLocal(
            editingNote.localId,
            titleInput.trim(),
            contentInput.trim(),
          );
          const local = await getAllLocal();
          setNotes(local.map(fromLocal));
        }
      } else {
        if (connected) {
          await notesAPI.create({
            title: titleInput.trim(),
            content: contentInput.trim(),
          });
          await loadNotes();
        } else {
          await saveLocal(titleInput.trim(), contentInput.trim());
          const local = await getAllLocal();
          setNotes(local.map(fromLocal));
        }
      }
      closeModal();
    } catch (e) {
      Alert.alert("Error", "No se pudo guardar la nota.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (note: AnyNote) => {
    Alert.alert("Eliminar nota", `¿Eliminar "${note.title}"?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            if (online && note.serverId) {
              await notesAPI.delete(note.serverId);
            }
            await deleteLocal(note.localId);
            await loadNotes();
          } catch (e) {
            await deleteLocal(note.localId);
            await loadNotes();
          }
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert("Cerrar sesión", "¿Seguro que quieres salir?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Salir",
        onPress: async () => {
          await logout();
          router.replace("/auth/login");
        },
      },
    ]);
  };

  const renderNote = ({ item }: { item: AnyNote }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => openEdit(item)}
      activeOpacity={0.85}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.title}
        </Text>
        {!item.isSynced && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>offline</Text>
          </View>
        )}
      </View>
      {!!item.content && (
        <Text style={styles.cardContent} numberOfLines={2}>
          {item.content}
        </Text>
      )}
      <View style={styles.cardFooter}>
        <Text style={styles.cardDate}>
          {new Date(item.updatedAt).toLocaleDateString("es-CO", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </Text>
        <TouchableOpacity
          onPress={() => handleDelete(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.deleteBtn}>🗑</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hola, {user?.username} 👋</Text>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.dot,
                online ? styles.dotOnline : styles.dotOffline,
              ]}
            />
            <Text style={styles.statusText}>
              {online ? "En línea" : "Sin conexión"}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Salir</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar notas..."
          placeholderTextColor="#aaa"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#4f46e5"
          style={{ marginTop: 60 }}
        />
      ) : (
        <FlatList
          data={filteredNotes}
          keyExtractor={(item) => String(item.localId)}
          renderItem={renderNote}
          contentContainerStyle={
            filteredNotes.length === 0 ? styles.emptyContainer : styles.list
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>{searchQuery ? "🔍" : "📭"}</Text>
              <Text style={styles.emptyText}>
                {searchQuery ? "Sin resultados" : "Sin notas aún"}
              </Text>
              <Text style={styles.emptySubtext}>
                {searchQuery
                  ? `No hay notas que coincidan con "${searchQuery}"`
                  : "Toca el botón + para crear tu primera nota"}
              </Text>
            </View>
          }
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={openCreate}
        activeOpacity={0.85}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {editingNote ? "Editar nota" : "Nueva nota"}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Título"
              placeholderTextColor="#aaa"
              value={titleInput}
              onChangeText={setTitleInput}
              maxLength={200}
            />
            <TextInput
              style={[styles.modalInput, styles.modalTextarea]}
              placeholder="Contenido (opcional)"
              placeholderTextColor="#aaa"
              value={contentInput}
              onChangeText={setContentInput}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={closeModal}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, saving && styles.btnDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.saveText}>
                    {editingNote ? "Actualizar" : "Guardar"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f0f4ff" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e8ecf8",
  },
  greeting: { fontSize: 18, fontWeight: "700", color: "#1a1a2e" },
  statusRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  dotOnline: { backgroundColor: "#22c55e" },
  dotOffline: { backgroundColor: "#f59e0b" },
  statusText: { fontSize: 12, color: "#666" },
  logoutBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#fee2e2",
    borderRadius: 10,
  },
  logoutText: { color: "#dc2626", fontWeight: "600", fontSize: 13 },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e8ecf8",
  },
  searchInput: {
    backgroundColor: "#f7f8fc",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    color: "#1a1a2e",
    borderWidth: 1,
    borderColor: "#e0e4f0",
  },
  list: { padding: 16, paddingBottom: 100 },
  emptyContainer: { flex: 1 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1a1a2e",
    flex: 1,
    marginRight: 8,
  },
  badge: {
    backgroundColor: "#fef3c7",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, color: "#92400e", fontWeight: "600" },
  cardContent: { fontSize: 14, color: "#666", marginTop: 6, lineHeight: 20 },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  cardDate: { fontSize: 12, color: "#aaa" },
  deleteBtn: { fontSize: 18 },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
  },
  emptyEmoji: { fontSize: 60, marginBottom: 16 },
  emptyText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#333",
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    paddingHorizontal: 40,
  },
  fab: {
    position: "absolute",
    bottom: 32,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#4f46e5",
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: "#4f46e5",
    shadowOpacity: 0.4,
    shadowRadius: 12,
  },
  fabText: { color: "#fff", fontSize: 32, lineHeight: 36, fontWeight: "300" },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1a1a2e",
    marginBottom: 20,
  },
  modalInput: {
    backgroundColor: "#f7f8fc",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    color: "#1a1a2e",
    borderWidth: 1,
    borderColor: "#e0e4f0",
    marginBottom: 12,
  },
  modalTextarea: { height: 120, paddingTop: 13 },
  modalActions: { flexDirection: "row", gap: 12, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#f1f1f5",
  },
  cancelText: { color: "#666", fontWeight: "600", fontSize: 15 },
  saveBtn: {
    flex: 2,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    backgroundColor: "#4f46e5",
  },
  saveText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  btnDisabled: { opacity: 0.6 },
});

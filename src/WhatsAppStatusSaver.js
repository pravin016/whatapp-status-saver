import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  Alert,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  Modal,
  Animated,
  StatusBar,
  SafeAreaView
} from 'react-native';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import Icon from 'react-native-vector-icons/MaterialIcons';
import Video from 'react-native-video';
import LinearGradient from 'react-native-linear-gradient';

const { width, height } = Dimensions.get('window');

// Skeleton Loading Component
const StatusSkeleton = () => {
  const fadeAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [fadeAnim]);

  return (
    <View style={styles.skeletonContainer}>
      {[...Array(6)].map((_, index) => (
        <Animated.View
          key={index}
          style={[
            styles.skeletonItem,
            { opacity: fadeAnim }
          ]}
        >
          <View style={styles.skeletonThumbnail} />
          <View style={styles.skeletonText} />
        </Animated.View>
      ))}
    </View>
  );
};

const WhatsAppStatusSaver = () => {
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const statusDirs = [
    '/WhatsApp/Media/.Statuses',
    '/Android/media/com.whatsapp/WhatsApp/Media/.Statuses',
    '/WhatsApp Business/Media/.Statuses',
  ];

  const requestStoragePermission = async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
          PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
        ]);
        
        if (
          granted['android.permission.READ_EXTERNAL_STORAGE'] === PermissionsAndroid.RESULTS.GRANTED &&
          granted['android.permission.WRITE_EXTERNAL_STORAGE'] === PermissionsAndroid.RESULTS.GRANTED
        ) {
          setPermissionGranted(true);
          loadStatuses();
        } else {
          Alert.alert('Permission Required', 'Storage permission is needed to access WhatsApp statuses');
        }
      }
    } catch (err) {
      console.warn(err);
    }
  };

  const isVideoFile = (filename) => {
    return filename.toLowerCase().endsWith('.mp4');
  };

  const loadStatuses = async () => {
    if (!permissionGranted) return;

    setLoading(true);
    try {
      let allStatuses = [];

      for (const dir of statusDirs) {
        const fullPath = RNFS.ExternalStorageDirectoryPath + dir;
        
        try {
          const exists = await RNFS.exists(fullPath);
          if (exists) {
            const files = await RNFS.readDir(fullPath);
            
            const statusFiles = files
              .filter(file => 
                file.isFile() && 
                (file.name.endsWith('.jpg') || 
                 file.name.endsWith('.jpeg') || 
                 file.name.endsWith('.png') || 
                 file.name.endsWith('.mp4'))
              )
              .map(file => ({
                id: file.path,
                path: file.path,
                name: file.name,
                isVideo: isVideoFile(file.name),
                size: file.size,
                timestamp: file.mtime || new Date()
              }));

            allStatuses = [...allStatuses, ...statusFiles];
          }
        } catch (error) {
          console.log(`Directory not found: ${dir}`);
        }
      }

      const uniqueStatuses = allStatuses.filter((status, index, self) =>
        index === self.findIndex(s => s.path === status.path)
      );

      setStatuses(uniqueStatuses);
    } catch (error) {
      console.error('Error loading statuses:', error);
      Alert.alert('Error', 'Failed to load statuses. Make sure you have viewed statuses in WhatsApp.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const downloadStatus = async (status) => {
    try {
      const downloadsDir = RNFS.DownloadDirectoryPath;
      const fileName = `WhatsApp_Status_${Date.now()}_${status.name}`;
      const destinationPath = `${downloadsDir}/${fileName}`;

      await RNFS.copyFile(status.path, destinationPath);
      
      Alert.alert('✅ Saved!', `Status saved to Downloads\n${fileName}`);
    } catch (error) {
      console.error('Download error:', error);
      Alert.alert('Error', 'Failed to save status');
    }
  };

  const shareStatus = async (status) => {
    try {
      const options = {
        url: `file://${status.path}`,
        type: status.isVideo ? 'video/mp4' : 'image/jpeg',
      };
      
      await Share.open(options);
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  const previewMedia = (status) => {
    setSelectedMedia(status);
    setModalVisible(true);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadStatuses();
  };

  const renderStatusItem = ({ item, index }) => (
    <TouchableOpacity 
      style={styles.statusCard}
      onPress={() => previewMedia(item)}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={['#f8f9fa', '#e9ecef']}
        style={styles.cardGradient}
      >
        {item.isVideo ? (
          <View style={styles.thumbnailContainer}>
            <Video
              source={{ uri: `file://${item.path}` }}
              style={styles.thumbnail}
              paused={true}
              resizeMode="cover"
            />
            <View style={styles.videoOverlay}>
              <Icon name="play-arrow" size={32} color="white" />
              <View style={styles.durationBadge}>
                <Text style={styles.durationText}>VIDEO</Text>
              </View>
            </View>
          </View>
        ) : (
          <Image 
            source={{ uri: `file://${item.path}` }} 
            style={styles.thumbnail}
            resizeMode="cover"
          />
        )}
        
        <View style={styles.cardFooter}>
          <View style={styles.fileInfo}>
            <Text style={styles.fileName} numberOfLines={1}>
              {item.name.length > 15 ? item.name.substring(0, 15) + '...' : item.name}
            </Text>
            <Text style={styles.fileSize}>
              {(item.size / (1024 * 1024)).toFixed(1)} MB
            </Text>
          </View>
          
          <View style={styles.actionButtons}>
            <TouchableOpacity 
              style={[styles.actionBtn, styles.downloadBtn]}
              onPress={() => downloadStatus(item)}
            >
              <Icon name="file-download" size={20} color="white" />
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.actionBtn, styles.shareBtn]}
              onPress={() => shareStatus(item)}
            >
              <Icon name="share" size={20} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  const MediaPreviewModal = () => (
    <Modal
      visible={modalVisible}
      transparent={true}
      animationType="slide"
      onRequestClose={() => setModalVisible(false)}
    >
      <View style={styles.modalContainer}>
        <LinearGradient
          colors={['rgba(0,0,0,0.9)', 'rgba(0,0,0,0.7)']}
          style={styles.modalBackground}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
            >
              <Icon name="close" size={28} color="white" />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Preview</Text>
            <View style={styles.modalActions}>
              {selectedMedia && (
                <>
                  <TouchableOpacity 
                    style={styles.modalActionBtn}
                    onPress={() => downloadStatus(selectedMedia)}
                  >
                    <Icon name="file-download" size={24} color="white" />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.modalActionBtn}
                    onPress={() => shareStatus(selectedMedia)}
                  >
                    <Icon name="share" size={24} color="white" />
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
          
          {selectedMedia && (
            <View style={styles.mediaContainer}>
              {selectedMedia.isVideo ? (
                <Video
                  source={{ uri: `file://${selectedMedia.path}` }}
                  style={styles.fullMedia}
                  resizeMode="contain"
                  controls={true}
                  paused={false}
                  repeat={true}
                />
              ) : (
                <Image 
                  source={{ uri: `file://${selectedMedia.path}` }} 
                  style={styles.fullMedia}
                  resizeMode="contain"
                />
              )}
            </View>
          )}
        </LinearGradient>
      </View>
    </Modal>
  );

  const EmptyState = () => (
    <View style={styles.emptyContainer}>
      <LinearGradient
        colors={['#667eea', '#764ba2']}
        style={styles.emptyIcon}
      >
        <Icon name="photo-library" size={60} color="white" />
      </LinearGradient>
      <Text style={styles.emptyTitle}>No Statuses Found</Text>
      <Text style={styles.emptySubtitle}>
        View statuses in WhatsApp first, then refresh to see them here
      </Text>
      <TouchableOpacity 
        style={styles.primaryButton}
        onPress={requestStoragePermission}
      >
        <Text style={styles.primaryButtonText}>Grant Permissions</Text>
      </TouchableOpacity>
    </View>
  );

  useEffect(() => {
    requestStoragePermission();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar backgroundColor="#128C7E" barStyle="light-content" />
      
      {/* Header */}
      <LinearGradient
        colors={['#128C7E', '#075E54']}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Status Saver</Text>
          <Text style={styles.headerSubtitle}>Download & Share Statuses</Text>
        </View>
        <TouchableOpacity 
          style={styles.refreshButton}
          onPress={onRefresh}
          disabled={refreshing}
        >
          <Icon name="refresh" size={24} color="white" />
        </TouchableOpacity>
      </LinearGradient>

      {/* Content */}
      <View style={styles.content}>
        {loading ? (
          <StatusSkeleton />
        ) : statuses.length > 0 ? (
          <FlatList
            data={statuses}
            renderItem={renderStatusItem}
            keyExtractor={item => item.id}
            numColumns={2}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        ) : (
          <EmptyState />
        )}
      </View>

      <MediaPreviewModal />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f0f0',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  headerSubtitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
  },
  refreshButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  content: {
    flex: 1,
  },
  list: {
    padding: 12,
  },
  statusCard: {
    flex: 1,
    margin: 6,
    borderRadius: 16,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    overflow: 'hidden',
  },
  cardGradient: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  thumbnailContainer: {
    position: 'relative',
  },
  thumbnail: {
    width: '100%',
    height: 180,
    backgroundColor: '#e0e0e0',
  },
  videoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  durationBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  durationText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: 'white',
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  fileSize: {
    fontSize: 10,
    color: '#666',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  downloadBtn: {
    backgroundColor: '#4CAF50',
  },
  shareBtn: {
    backgroundColor: '#2196F3',
  },
  // Skeleton Styles
  skeletonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
  },
  skeletonItem: {
    width: (width - 48) / 2,
    margin: 6,
    borderRadius: 16,
    backgroundColor: '#e0e0e0',
    overflow: 'hidden',
  },
  skeletonThumbnail: {
    width: '100%',
    height: 180,
    backgroundColor: '#f0f0f0',
  },
  skeletonText: {
    height: 40,
    margin: 12,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.95)',
  },
  modalBackground: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  closeButton: {
    padding: 8,
  },
  modalTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalActionBtn: {
    padding: 8,
  },
  mediaContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullMedia: {
    width: width,
    height: height * 0.7,
  },
  // Empty State Styles
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 32,
  },
  primaryButton: {
    backgroundColor: '#128C7E',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 25,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  primaryButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default WhatsAppStatusSaver;
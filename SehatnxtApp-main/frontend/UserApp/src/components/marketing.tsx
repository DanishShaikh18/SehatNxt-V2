import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Image,
  StyleSheet,
  View,
} from 'react-native';
import { APP_ASSETS } from '../constants/assets';

const { width } = Dimensions.get('window');

const SLIDE_WIDTH = width; // Full screen width for "one slide only"
const AUTOPLAY_TIME = 5000; // Slower: 5 seconds per slide

const marketingData = [
  { id: '1', image: APP_ASSETS.marketing1 },
  { id: '2', image: APP_ASSETS.marketing2 },
  { id: '3', image: APP_ASSETS.marketing3 }
];

const MarketingSlider = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  // Triple data for infinite looping
  const extendedData = [...marketingData, ...marketingData, ...marketingData];
  const initialIndex = marketingData.length;

  useEffect(() => {
    const timer = setInterval(() => {
      let nextIndex = currentIndex + 1;

      flatListRef.current?.scrollToIndex({
        index: nextIndex,
        animated: true,
      });

      setCurrentIndex(nextIndex);
    }, AUTOPLAY_TIME);

    return () => clearInterval(timer);
  }, [currentIndex]);

  const handleScroll = (event: any) => {
    const contentOffset = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffset / SLIDE_WIDTH);

    // Silent jump logic for infinite feel
    if (index >= marketingData.length * 2) {
      flatListRef.current?.scrollToIndex({
        index: marketingData.length,
        animated: false,
      });
      setCurrentIndex(marketingData.length);
    } else if (index < marketingData.length) {
      flatListRef.current?.scrollToIndex({
        index: marketingData.length * 2 - 1,
        animated: false,
      });
      setCurrentIndex(marketingData.length * 2 - 1);
    } else {
      setCurrentIndex(index);
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={extendedData}
        keyExtractor={(_, index) => index.toString()}
        horizontal
        showsHorizontalScrollIndicator={false}
        pagingEnabled={true} // Forces one slide at a time
        initialScrollIndex={initialIndex}
        onMomentumScrollEnd={handleScroll}
        getItemLayout={(_, index) => ({
          length: SLIDE_WIDTH,
          offset: SLIDE_WIDTH * index,
          index,
        })}
        renderItem={({ item }) => (
          <View style={styles.slideWrapper}>
            <View style={styles.card}>
              <Image source={item.image} style={styles.image} resizeMode="cover" />
            </View>
          </View>
        )}
      />

      {/* Pagination Dots */}
      <View style={styles.dotsContainer}>
        {marketingData.map((_, index) => {
          const activeIndex = currentIndex % marketingData.length;
          return (
            <View
              key={index}
              style={[
                styles.dot,
                activeIndex === index && styles.activeDot
              ]}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
  },
  slideWrapper: {
    width: SLIDE_WIDTH,
    alignItems: 'center', // Centers the card within the full width
    justifyContent: 'center',
    paddingVertical: 10,
  },
  card: {
    width: width - 32, // Card has margins, but container is full width
    height: 180,
    borderRadius: 24,
    backgroundColor: '#fff',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 10,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 4,
  },
  activeDot: {
    width: 20,
    backgroundColor: '#3B82F6',
  },
});

export default MarketingSlider;
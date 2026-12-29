// A slide-to-confirm control. The user drags the thumb to the right end;
// onConfirm runs only if they drag at least 85% of the way. Used so a
// claim is never created by a stray tap.
//
// Phones use PanResponder (touch). Browsers do not reliably send mouse
// drags to PanResponder, so on web the same drag is handled with plain
// mouse listeners on the thumb and the window.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, PanResponder, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../theme';

const THUMB = 52;
const TRIGGER_RATIO = 0.85;
const IS_WEB = Platform.OS === 'web';

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// Runs when the user lets go: confirm if far enough, otherwise spring back.
function finishDrag(dx, maxX, x, onConfirm) {
  if (maxX > 0 && dx >= maxX * TRIGGER_RATIO) {
    Animated.timing(x, { toValue: maxX, duration: 120, useNativeDriver: false }).start();
    onConfirm();
  } else {
    Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
  }
}

export default function SlideToConfirm({ label, onConfirm, disabled = false, loading = false }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const thumbRef = useRef(null);
  const maxX = Math.max(trackWidth - THUMB, 0);
  const isDisabled = disabled || loading;

  // Touch handling for phones and tablets.
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !isDisabled,
        onMoveShouldSetPanResponder: () => !isDisabled,
        onPanResponderMove: (_, gesture) => {
          x.setValue(clamp(gesture.dx, 0, maxX));
        },
        onPanResponderRelease: (_, gesture) => {
          finishDrag(gesture.dx, maxX, x, onConfirm);
        },
        onPanResponderTerminate: () => {
          Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
        },
      }),
    [isDisabled, maxX, onConfirm, x]
  );

  // Mouse handling for the browser.
  useEffect(() => {
    if (!IS_WEB || isDisabled) return undefined;
    const thumb = thumbRef.current;
    if (!thumb || typeof thumb.addEventListener !== 'function') return undefined;

    let startClientX = null;
    let dx = 0;

    const handleMouseDown = (event) => {
      startClientX = event.clientX;
      dx = 0;
      event.preventDefault();
    };
    const handleMouseMove = (event) => {
      if (startClientX === null) return;
      dx = event.clientX - startClientX;
      x.setValue(clamp(dx, 0, maxX));
    };
    const handleMouseUp = () => {
      if (startClientX === null) return;
      startClientX = null;
      finishDrag(dx, maxX, x, onConfirm);
    };

    thumb.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      thumb.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDisabled, maxX, onConfirm, x]);

  // Bring the thumb back when a request fails, so the user can try again.
  useEffect(() => {
    if (!loading) x.setValue(0);
  }, [loading, x]);

  return (
    <View
      style={[styles.track, isDisabled && styles.trackDisabled]}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint="Slide the button all the way to the right to confirm"
    >
      <Text style={styles.label}>{loading ? 'Claiming...' : label}</Text>
      <Animated.View
        ref={thumbRef}
        {...(IS_WEB ? {} : panResponder.panHandlers)}
        style={[styles.thumb, { transform: [{ translateX: x }] }, isDisabled && styles.thumbDisabled]}
      >
        <Text style={styles.arrows}>{'>>'}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: THUMB + 8,
    borderRadius: (THUMB + 8) / 2,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: 'center',
    marginTop: spacing.sm,
    overflow: 'hidden',
  },
  trackDisabled: { opacity: 0.6 },
  label: {
    textAlign: 'center',
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 16,
    paddingLeft: THUMB / 2,
  },
  thumb: {
    position: 'absolute',
    left: 4,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbDisabled: { backgroundColor: colors.textMuted },
  arrows: { color: '#FFFFFF', fontWeight: '800', fontSize: 18 },
});

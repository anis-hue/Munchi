// Create / Edit Deal form screen (for Vendors and Admins).
// Create mode sends POST /deals; Edit mode sends PATCH /deals/{id}.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Screen from '../../components/Screen';
import FormInput from '../../components/FormInput';
import PrimaryButton from '../../components/PrimaryButton';
import MessageBanner from '../../components/MessageBanner';
import FilterChips from '../../components/FilterChips';
import { DIET_TAGS, TagPicker } from '../../components/DietTags';
import { apiRequest } from '../../lib/api';
import { colors, spacing } from '../../theme';

// Compares tag lists regardless of order.
function sortedKey(list) {
  return [...(list || [])].sort().join(',');
}

const CATEGORY_PRESETS = [
  'Ready-to-Eat',
  'Surplus Meal',
  'Bakery',
  'Near-Expiry Grocery',
  'Dessert',
];

const AUDIENCE_OPTIONS = [
  { value: true, label: 'Verified students only' },
  { value: false, label: 'Everyone' },
];

// Halal is set per shop; each deal can follow the shop or override it.
// The tag picker below leaves halal out, because this control replaces it.
const HALAL_OPTIONS = [
  { value: 'follow_shop', label: 'Follow shop' },
  { value: 'halal', label: 'Halal' },
  { value: 'not_halal', label: 'Not halal' },
];
const NON_HALAL_TAG_OPTIONS = DIET_TAGS.filter((tag) => tag.key !== 'halal');

const CREATE_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
];

const EDIT_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'sold_out', label: 'Sold out' },
  { value: 'expired', label: 'Expired' },
];

function computeDiscountedPrice(originalStr, discountStr) {
  const original = Number(originalStr);
  const discount = Number(discountStr);
  if (!Number.isFinite(original) || original <= 0) return '';
  if (!Number.isFinite(discount) || discount < 0 || discount > 90) return '';
  return (original * (1 - discount / 100)).toFixed(2);
}

export default function DealFormScreen({ navigation, route }) {
  const editingDeal = route.params?.deal || null;
  const isEdit = Boolean(editingDeal);

  const [vendors, setVendors] = useState(route.params?.vendors || []);
  const [vendorId, setVendorId] = useState(
    editingDeal?.vendor_id || route.params?.vendors?.[0]?.id || ''
  );
  const [title, setTitle] = useState(editingDeal?.title || '');
  const [category, setCategory] = useState(editingDeal?.category || 'Ready-to-Eat');
  const [originalPrice, setOriginalPrice] = useState(
    editingDeal ? String(editingDeal.original_price) : ''
  );
  const [discountPct, setDiscountPct] = useState(
    editingDeal ? String(editingDeal.discount_pct) : '30'
  );
  const [currentPrice, setCurrentPrice] = useState(
    editingDeal ? String(editingDeal.current_price) : ''
  );
  const [stockQuantity, setStockQuantity] = useState(
    editingDeal ? String(editingDeal.stock_quantity) : '5'
  );
  const [expiryDate, setExpiryDate] = useState(editingDeal?.expiry_date || '');
  const [studentOnly, setStudentOnly] = useState(
    editingDeal ? Boolean(editingDeal.student_only) : true
  );
  const [status, setStatus] = useState(editingDeal?.status || 'active');
  const [imageUrl, setImageUrl] = useState(editingDeal?.image_url || '');
  const [tags, setTags] = useState((editingDeal?.tags || []).filter((key) => key !== 'halal'));
  const [halalChoice, setHalalChoice] = useState(editingDeal?.halal_choice || 'follow_shop');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Edit deal' : 'Create deal' });
  }, [isEdit, navigation]);

  useEffect(() => {
    if (isEdit || vendors.length > 0) return;
    apiRequest('/deals/vendors?mine=true')
      .then((data) => {
        const list = data.vendors || [];
        setVendors(list);
        if (list.length > 0) setVendorId((prev) => prev || list[0].id);
      })
      .catch((loadError) => setSubmitError(loadError.message));
  }, [isEdit, vendors.length]);

  function handleOriginalPriceChange(value) {
    setOriginalPrice(value);
    const computed = computeDiscountedPrice(value, discountPct);
    if (computed) setCurrentPrice(computed);
  }

  function handleDiscountChange(value) {
    setDiscountPct(value);
    const computed = computeDiscountedPrice(originalPrice, value);
    if (computed) setCurrentPrice(computed);
  }

  function validate() {
    const nextErrors = {};
    const orig = Number(originalPrice);
    const disc = Number(discountPct);
    const curr = Number(currentPrice);
    const stock = Number(stockQuantity);

    if (!isEdit) {
      if (!vendorId) nextErrors.vendorId = 'Please select a vendor.';
      if (title.trim().length < 2) nextErrors.title = 'Title must be at least 2 characters.';
      if (category.trim().length < 2) nextErrors.category = 'Category must be at least 2 characters.';
      if (!Number.isFinite(orig) || orig <= 0 || orig > 10000) {
        nextErrors.originalPrice = 'Enter an original price greater than 0.';
      }
    }

    if (expiryDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) {
      nextErrors.expiryDate = 'Use YYYY-MM-DD format (e.g. 2026-12-20).';
    }

    if (!Number.isFinite(disc) || disc < 0 || disc > 90) {
      nextErrors.discountPct = 'Discount must be between 0 and 90%.';
    }
    if (!Number.isFinite(curr) || curr < 0) {
      nextErrors.currentPrice = 'Enter a valid current price.';
    } else if (Number.isFinite(orig) && curr > orig) {
      nextErrors.currentPrice = 'Current price cannot exceed original price.';
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      nextErrors.stockQuantity = 'Stock must be a whole number (0 or more).';
    }
    const link = imageUrl.trim();
    if (link && !/^https?:\/\/\S+$/i.test(link)) {
      nextErrors.imageUrl = 'Photo link must start with http:// or https://';
    }

    return nextErrors;
  }

  async function handleSave() {
    setSubmitError(null);
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    try {
      if (isEdit) {
        const newExpiry = expiryDate.trim();
        const body = {
          discount_pct: Number(discountPct),
          current_price: Number(currentPrice),
          stock_quantity: Number(stockQuantity),
          status,
        };
        // Only send the expiry when the vendor changed it, so an old deal
        // can still be updated after its date has passed.
        if (newExpiry !== (editingDeal.expiry_date || '')) {
          if (newExpiry) body.expiry_date = newExpiry;
          else body.clear_expiry = true;
        }
        // Photo: add or change it by pasting a link, or remove it by clearing the field.
        const newPhoto = imageUrl.trim();
        if (newPhoto !== (editingDeal.image_url || '')) {
          if (newPhoto) body.image_url = newPhoto;
          else body.clear_image = true;
        }
        if (sortedKey(tags) !== sortedKey((editingDeal.tags || []).filter((key) => key !== 'halal'))) {
          body.tags = tags;
        }
        if (halalChoice !== (editingDeal.halal_choice || 'follow_shop')) {
          body.halal_choice = halalChoice;
        }
        await apiRequest(`/deals/${editingDeal.id}`, { method: 'PATCH', body });
        navigation.popTo('ManageDeals', { message: `Updated "${editingDeal.title}".` });
      } else {
        await apiRequest('/deals', {
          method: 'POST',
          body: {
            vendor_id: vendorId,
            title: title.trim(),
            category: category.trim(),
            original_price: Number(originalPrice),
            discount_pct: Number(discountPct),
            current_price: Number(currentPrice),
            stock_quantity: Number(stockQuantity),
            expiry_date: expiryDate.trim() || null,
            student_only: studentOnly,
            status,
            image_url: imageUrl.trim() || null,
            tags,
            halal_choice: halalChoice,
          },
        });
        navigation.popTo('ManageDeals', { message: `Created "${title.trim()}".` });
      }
    } catch (saveError) {
      setSubmitError(saveError.message);
      setSaving(false);
    }
  }

  return (
    <Screen>
      <MessageBanner type="error" message={submitError} />

      {isEdit ? (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{editingDeal.title}</Text>
          <Text style={styles.summaryMeta}>
            {editingDeal.vendor_name || 'Campus Vendor'} · Original price RM{' '}
            {Number(editingDeal.original_price).toFixed(2)}
          </Text>
        </View>
      ) : (
        <>
          <Text style={styles.label}>Vendor</Text>
          <View style={styles.chipsWrap}>
            {vendors.map((v) => {
              const selected = vendorId === v.id;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => setVendorId(v.id)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {v.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {errors.vendorId ? <Text style={styles.error}>{errors.vendorId}</Text> : null}

          <FormInput
            label="Deal title"
            value={title}
            onChangeText={setTitle}
            error={errors.title}
            placeholder="e.g. Onigiri Tuna Mayo"
            maxLength={120}
          />

          <Text style={styles.label}>Quick category</Text>
          <FilterChips
            options={CATEGORY_PRESETS.map((c) => ({ value: c, label: c }))}
            value={CATEGORY_PRESETS.includes(category) ? category : null}
            onChange={(value) => setCategory(value)}
          />
          <FormInput
            label="Category"
            value={category}
            onChangeText={setCategory}
            error={errors.category}
            placeholder="e.g. Ready-to-Eat"
            maxLength={50}
          />

          <FormInput
            label="Original price (RM)"
            value={originalPrice}
            onChangeText={handleOriginalPriceChange}
            error={errors.originalPrice}
            placeholder="e.g. 5.90"
            keyboardType="decimal-pad"
          />
        </>
      )}

      <FormInput
        label="Discount (%)"
        value={discountPct}
        onChangeText={handleDiscountChange}
        error={errors.discountPct}
        placeholder="0 to 90"
        keyboardType="decimal-pad"
      />

      <FormInput
        label="Current price (RM)"
        value={currentPrice}
        onChangeText={setCurrentPrice}
        error={errors.currentPrice}
        placeholder="Auto-calculated from discount"
        keyboardType="decimal-pad"
      />

      <FormInput
        label="Stock quantity"
        value={stockQuantity}
        onChangeText={setStockQuantity}
        error={errors.stockQuantity}
        placeholder="e.g. 5"
        keyboardType="number-pad"
      />

      <FormInput
        label="Expiry date (optional, YYYY-MM-DD)"
        value={expiryDate}
        onChangeText={setExpiryDate}
        error={errors.expiryDate}
        placeholder="e.g. 2026-12-20 (leave empty for no end date)"
        autoCapitalize="none"
      />

      <FormInput
            label="Photo link of the food (optional, https://...)"
            value={imageUrl}
            onChangeText={setImageUrl}
            error={errors.imageUrl}
            placeholder="Paste a link to a real photo of the food"
            autoCapitalize="none"
          />

      <Text style={styles.label}>Halal</Text>
      <FilterChips options={HALAL_OPTIONS} value={halalChoice} onChange={setHalalChoice} />
      <Text style={styles.hint}>
        {'"Follow shop" uses the shop\'s halal setting, changed on your Profile. Choose Halal or Not halal only if this product differs from the shop.'}
      </Text>

      <TagPicker
        selected={tags}
        onChange={setTags}
        label="Dietary tags (optional)"
        options={NON_HALAL_TAG_OPTIONS}
      />

      {!isEdit ? (
        <>
          <Text style={styles.label}>Who can see this deal?</Text>
          <FilterChips
            options={AUDIENCE_OPTIONS}
            value={studentOnly}
            onChange={setStudentOnly}
          />
        </>
      ) : null}

      <Text style={styles.label}>Status</Text>
      <FilterChips
        options={isEdit ? EDIT_STATUS_OPTIONS : CREATE_STATUS_OPTIONS}
        value={status}
        onChange={setStatus}
      />

      <PrimaryButton
        title={isEdit ? 'Save changes' : 'Create deal'}
        onPress={handleSave}
        loading={saving}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  hint: { fontSize: 13, color: colors.textMuted, lineHeight: 18, marginTop: spacing.xs, marginBottom: spacing.md },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  chipTextSelected: { color: colors.primaryDark },
  error: { color: colors.error, fontSize: 13, marginTop: -spacing.sm, marginBottom: spacing.md },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  summaryMeta: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
});

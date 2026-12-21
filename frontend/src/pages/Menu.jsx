import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { menuAPI } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext';

const SPICY_LEVELS = [
  { level: 1, label: 'Không cay', color: '#a0aec0', bg: '#f7fafc', emoji: '😴' },
  { level: 2, label: 'Rất nhẹ',   color: '#d69e2e', bg: '#fffff0', emoji: '😊' },
  { level: 3, label: 'Nhẹ',       color: '#dd6b20', bg: '#fffaf0', emoji: '😋' },
  { level: 4, label: 'Vừa',       color: '#e53e3e', bg: '#fff5f5', emoji: '😅' },
  { level: 5, label: 'Cay',       color: '#c53030', bg: '#fff5f5', emoji: '😰' },
  { level: 6, label: 'Rất cay',   color: '#9b2c2c', bg: '#fff5f5', emoji: '🥵' },
  { level: 7, label: 'Cực cay',   color: '#742a2a', bg: '#fff5f5', emoji: '💀' },
];

const Menu = () => {
  const { user } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [menuItems, setMenuItems] = useState([]);
  const [message, setMessage] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showSpicyModal, setShowSpicyModal] = useState(false);
  const [pendingItem, setPendingItem] = useState(null);
  const [selectedSpicyLevel, setSelectedSpicyLevel] = useState(1);
  const itemsPerPage = 6;

  // Helper function to get image URL
  const getImageUrl = (imagePath) => {
    if (!imagePath) {
      return 'https://via.placeholder.com/300x200?text=No+Image';
    }
    // If it's already a full URL (http/https), use it directly
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }
    // If it's a base64 image, use it directly
    if (imagePath.startsWith('data:image/')) {
      return imagePath;
    }
    // If it's an upload path from backend, add backend URL
    if (imagePath.startsWith('/uploads/')) {
      const backendUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || 'https://food-micay.onrender.com';
      return `${backendUrl}${imagePath}`;
    }
    // If it's a local public path (/images/...), use it directly
    if (imagePath.startsWith('/')) {
      return imagePath;
    }
    // Fallback
    return 'https://via.placeholder.com/300x200?text=No+Image';
  };

  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    loadMenuItems();
  }, []);

  const loadMenuItems = async () => {
    setLoading(true);
    setLoadError('');

    try {
      const items = await menuAPI.getAll();
      if (items && items.length > 0) {
        setMenuItems(items);
        setLoading(false);
        return;
      }
      throw new Error('Không có dữ liệu menu từ API');
    } catch (error) {
      console.error('Error loading menu from API:', error);
      const stored = localStorage.getItem('menuItems');
      if (stored) {
        try {
          const items = JSON.parse(stored);
          setMenuItems(items);
        } catch (parseError) {
          console.error('Error parsing menuItems from localStorage:', parseError);
          setMenuItems([]);
          setLoadError('Không thể tải danh sách món ăn. Vui lòng thử lại sau.');
        }
      } else {
        setMenuItems([]);
        setLoadError('Không thể tải danh sách món ăn. Vui lòng kiểm tra kết nối đến backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  const isOutOfStock = (item) => item.quantity !== null && item.quantity !== undefined && item.quantity === 0;

  const handleAddToCartClick = (item) => {
    if (isOutOfStock(item)) return;
    setPendingItem(item);
    setSelectedSpicyLevel(1);
    setShowSpicyModal(true);
  };

  const confirmAddToCart = () => {
    if (!pendingItem) return;
    try {
      const cartKey = user ? `cart_${user.id}` : 'cart_guest';
      const cart = JSON.parse(localStorage.getItem(cartKey) || '[]');

      // Kiểm tra tồn kho: tổng số lượng trong giỏ (mọi độ cay) không vượt stock
      if (pendingItem.quantity !== null && pendingItem.quantity !== undefined) {
        const totalInCart = cart
          .filter(cartItem => cartItem.id === pendingItem.id)
          .reduce((sum, cartItem) => sum + cartItem.quantity, 0);
        if (totalInCart >= pendingItem.quantity) {
          setMessage(`Chỉ còn ${pendingItem.quantity} suất trong kho, không thể thêm!`);
          setTimeout(() => setMessage(''), 3000);
          setShowSpicyModal(false);
          setPendingItem(null);
          return;
        }
      }

      const existingItem = cart.find(
        cartItem => cartItem.id === pendingItem.id && cartItem.spicyLevel === selectedSpicyLevel
      );

      if (existingItem) {
        existingItem.quantity += 1;
      } else {
        cart.push({
          ...pendingItem,
          quantity: 1,
          spicyLevel: selectedSpicyLevel,
          stockQuantity: pendingItem.quantity ?? null,
          image: pendingItem.image || 'https://via.placeholder.com/80x80?text=Food'
        });
      }

      localStorage.setItem(cartKey, JSON.stringify(cart));
      const cartCount = cart.reduce((sum, cartItem) => sum + cartItem.quantity, 0);
      window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { count: cartCount } }));
      setMessage(`Đã thêm ${pendingItem.name} (Độ cay ${selectedSpicyLevel}) vào giỏ hàng!`);
      setTimeout(() => setMessage(''), 2500);
    } catch (error) {
      console.error('Error adding item to cart:', error);
      setLoadError('Không thể thêm món ăn vào giỏ hàng. Vui lòng thử lại.');
    }
    setShowSpicyModal(false);
    setPendingItem(null);
  };

  const categories = [
    { id: 'all', name: 'Tất Cả' },
    { id: 'main', name: 'Món Chính' },
    { id: 'dessert', name: 'Tráng Miệng' },
    { id: 'drink', name: 'Đồ Uống' }
  ];

  const categoryOrder = { main: 0, drink: 1, dessert: 2 };

  const filteredItems = selectedCategory === 'all'
    ? [...menuItems].sort((a, b) => (categoryOrder[a.category] ?? 99) - (categoryOrder[b.category] ?? 99))
    : menuItems.filter(item => item.category === selectedCategory);

  // Phân trang
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedItems = filteredItems.slice(startIndex, endIndex);

  // Reset về trang 1 khi đổi category
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory]);

  const formatPrice = (price) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(price);
  };

  if (loading) {
    return (
      <div className="section">
        <div className="container">
          <p>Đang tải danh sách món ăn...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="section">
      <div className="container">
        <h2>Thực Đơn</h2>
        
        {message && (
          <div style={{
            background: '#e6fffa',
            color: '#48bb78',
            padding: '1rem',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            border: '1px solid #9ae6b4',
            textAlign: 'center',
            fontWeight: '600'
          }}>
            {message}
          </div>
        )}
        
        {/* Category Filter */}
        {loadError && (
          <div style={{
            background: '#fff5f5',
            color: '#c53030',
            padding: '1rem',
            borderRadius: '10px',
            marginBottom: '1.5rem',
            border: '1px solid #fed7d7',
            textAlign: 'center'
          }}>
            {loadError}
          </div>
        )}
        <div style={{ 
          display: 'flex', 
          gap: '1rem', 
          justifyContent: 'center', 
          marginBottom: '3rem',
          flexWrap: 'wrap'
        }}>
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setSelectedCategory(category.id)}
              style={{
                padding: '0.5rem 1rem',
                border: '2px solid #ff6b35',
                background: selectedCategory === category.id ? '#ff6b35' : 'white',
                color: selectedCategory === category.id ? 'white' : '#ff6b35',
                borderRadius: '25px',
                cursor: 'pointer',
                fontWeight: 'bold',
                transition: 'all 0.3s'
              }}
            >
              {category.name}
            </button>
          ))}
        </div>

        {/* Menu Items */}
        <div className="grid">
          {paginatedItems.map((item) => {
            const outOfStock = isOutOfStock(item);
            return (
            <div key={item.id} className="food-card" style={{ position: 'relative', opacity: outOfStock ? 0.75 : 1 }}>
              {outOfStock && (
                <div style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  background: '#c53030',
                  color: 'white',
                  padding: '0.3rem 0.8rem',
                  borderRadius: '20px',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  zIndex: 1,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.3)'
                }}>
                  Hết hàng
                </div>
              )}
              <img
                src={getImageUrl(item.image)}
                alt={item.name}
                onError={(e) => {
                  e.target.src = 'https://via.placeholder.com/300x200?text=No+Image';
                }}
                style={{ filter: outOfStock ? 'grayscale(50%)' : 'none' }}
              />
              <div className="food-card-content">
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                {item.quantity !== null && item.quantity !== undefined && (
                  <div style={{
                    display: 'inline-block',
                    marginBottom: '0.5rem',
                    padding: '0.2rem 0.6rem',
                    borderRadius: '12px',
                    fontSize: '0.78rem',
                    fontWeight: '600',
                    background: item.quantity === 0 ? '#fed7d7' : item.quantity <= 5 ? '#fefcbf' : '#c6f6d5',
                    color: item.quantity === 0 ? '#c53030' : item.quantity <= 5 ? '#b7791f' : '#276749',
                    border: `1px solid ${item.quantity === 0 ? '#fc8181' : item.quantity <= 5 ? '#f6e05e' : '#68d391'}`
                  }}>
                    {item.quantity === 0 ? '✗ Hết hàng' : `✓ Còn ${item.quantity} suất`}
                  </div>
                )}
                <div className="food-card-footer">
                  <span className="price">{formatPrice(item.price)}</span>
                  <button
                    className="add-btn"
                    onClick={() => handleAddToCartClick(item)}
                    disabled={outOfStock}
                    style={outOfStock ? {
                      background: '#a0aec0',
                      cursor: 'not-allowed',
                      opacity: 0.7
                    } : {}}
                  >
                    {outOfStock ? 'Hết hàng' : 'Thêm vào giỏ'}
                  </button>
                </div>
              </div>
            </div>
            );
          })}
        </div>

        {filteredItems.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p>Không có món ăn nào trong danh mục này.</p>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '0.5rem',
            marginTop: '3rem',
            flexWrap: 'wrap'
          }}>
            <button
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1.5rem',
                border: '2px solid #e2e8f0',
                background: currentPage === 1 ? '#f7fafc' : 'white',
                color: currentPage === 1 ? '#cbd5e0' : '#2d3748',
                borderRadius: '8px',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                fontWeight: '600',
                transition: 'all 0.3s',
                opacity: currentPage === 1 ? 0.6 : 1
              }}
              onMouseEnter={(e) => {
                if (currentPage !== 1) {
                  e.currentTarget.style.background = '#f7fafc';
                  e.currentTarget.style.borderColor = '#667eea';
                }
              }}
              onMouseLeave={(e) => {
                if (currentPage !== 1) {
                  e.currentTarget.style.background = 'white';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                }
              }}
            >
              <ChevronLeft size={18} />
              Trước
            </button>

            {/* Page Numbers */}
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
                // Hiển thị tối đa 5 số trang, với logic để hiển thị ... khi cần
                if (
                  totalPages <= 7 ||
                  page === 1 ||
                  page === totalPages ||
                  (page >= currentPage - 1 && page <= currentPage + 1)
                ) {
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      style={{
                        minWidth: '40px',
                        height: '40px',
                        padding: '0.5rem',
                        border: '2px solid',
                        borderColor: currentPage === page ? '#667eea' : '#e2e8f0',
                        background: currentPage === page ? '#667eea' : 'white',
                        color: currentPage === page ? 'white' : '#2d3748',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontWeight: '600',
                        transition: 'all 0.3s'
                      }}
                      onMouseEnter={(e) => {
                        if (currentPage !== page) {
                          e.currentTarget.style.background = '#f7fafc';
                          e.currentTarget.style.borderColor = '#667eea';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (currentPage !== page) {
                          e.currentTarget.style.background = 'white';
                          e.currentTarget.style.borderColor = '#e2e8f0';
                        }
                      }}
                    >
                      {page}
                    </button>
                  );
                } else if (
                  page === currentPage - 2 ||
                  page === currentPage + 2
                ) {
                  return (
                    <span key={page} style={{ color: '#718096', padding: '0 0.25rem' }}>
                      ...
                    </span>
                  );
                }
                return null;
              })}
            </div>

            <button
              onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1.5rem',
                border: '2px solid #e2e8f0',
                background: currentPage === totalPages ? '#f7fafc' : 'white',
                color: currentPage === totalPages ? '#cbd5e0' : '#2d3748',
                borderRadius: '8px',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                fontWeight: '600',
                transition: 'all 0.3s',
                opacity: currentPage === totalPages ? 0.6 : 1
              }}
              onMouseEnter={(e) => {
                if (currentPage !== totalPages) {
                  e.currentTarget.style.background = '#f7fafc';
                  e.currentTarget.style.borderColor = '#667eea';
                }
              }}
              onMouseLeave={(e) => {
                if (currentPage !== totalPages) {
                  e.currentTarget.style.background = 'white';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                }
              }}
            >
              Sau
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {/* Page Info */}
        {filteredItems.length > 0 && (
          <div style={{
            textAlign: 'center',
            marginTop: '1rem',
            color: '#718096',
            fontSize: '0.9rem'
          }}>
            Hiển thị {startIndex + 1}-{Math.min(endIndex, filteredItems.length)} trong tổng số {filteredItems.length} món ăn
          </div>
        )}
      </div>

      {/* Spicy Level Modal */}
      {showSpicyModal && pendingItem && (
        <div
          onClick={() => setShowSpicyModal(false)}
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 1000, padding: '1rem'
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'white',
              borderRadius: '20px',
              padding: '2rem',
              width: '100%',
              maxWidth: '480px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)'
            }}
          >
            <h3 style={{ textAlign: 'center', color: '#2d3748', marginBottom: '0.5rem', fontSize: '1.3rem' }}>
              🔥 Chọn Độ Cay
            </h3>
            <p style={{ textAlign: 'center', color: '#718096', marginBottom: '1.5rem', fontSize: '0.95rem' }}>
              {pendingItem.name}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.5rem', marginBottom: '1.5rem' }}>
              {SPICY_LEVELS.map(({ level, label, color, bg, emoji }) => {
                const isSelected = selectedSpicyLevel === level;
                return (
                  <button
                    key={level}
                    onClick={() => setSelectedSpicyLevel(level)}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center',
                      gap: '0.4rem', padding: '0.75rem 0.25rem',
                      border: `2px solid ${isSelected ? color : '#e2e8f0'}`,
                      borderRadius: '12px',
                      background: isSelected ? bg : 'white',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: isSelected ? `0 4px 12px ${color}44` : 'none',
                      transform: isSelected ? 'scale(1.08)' : 'scale(1)'
                    }}
                  >
                    <span style={{ fontSize: '1.6rem', lineHeight: 1 }}>{emoji}</span>
                    <span style={{
                      fontSize: '0.7rem', fontWeight: '700', color: isSelected ? color : '#718096',
                      lineHeight: 1.2, textAlign: 'center'
                    }}>
                      {level}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{
              textAlign: 'center', padding: '0.75rem', borderRadius: '10px',
              background: SPICY_LEVELS[selectedSpicyLevel - 1].bg,
              border: `1px solid ${SPICY_LEVELS[selectedSpicyLevel - 1].color}44`,
              marginBottom: '1.5rem'
            }}>
              <span style={{ fontWeight: '700', color: SPICY_LEVELS[selectedSpicyLevel - 1].color }}>
                Cấp {selectedSpicyLevel}: {SPICY_LEVELS[selectedSpicyLevel - 1].label}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => setShowSpicyModal(false)}
                style={{
                  flex: 1, padding: '0.85rem', border: '2px solid #e2e8f0',
                  borderRadius: '10px', background: 'white', color: '#4a5568',
                  fontWeight: '600', cursor: 'pointer', fontSize: '1rem'
                }}
              >
                Hủy
              </button>
              <button
                onClick={confirmAddToCart}
                style={{
                  flex: 2, padding: '0.85rem', border: 'none',
                  borderRadius: '10px',
                  background: `linear-gradient(135deg, ${SPICY_LEVELS[selectedSpicyLevel - 1].color}, #ff6b35)`,
                  color: 'white', fontWeight: '700', cursor: 'pointer', fontSize: '1rem',
                  boxShadow: `0 4px 12px ${SPICY_LEVELS[selectedSpicyLevel - 1].color}66`
                }}
              >
                Thêm vào giỏ hàng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Menu;
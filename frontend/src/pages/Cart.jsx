import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const SPICY_LABELS  = ['', 'Không cay', 'Rất nhẹ', 'Nhẹ', 'Vừa', 'Cay', 'Rất cay', 'Cực cay'];
const SPICY_COLORS  = ['', '#a0aec0', '#d69e2e', '#dd6b20', '#e53e3e', '#c53030', '#9b2c2c', '#742a2a'];
const SPICY_EMOJIS  = ['', '😴', '😊', '😋', '😅', '😰', '🥵', '💀'];

const Cart = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState([]);
  const [message, setMessage] = useState('');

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

  useEffect(() => {
    // Load cart from localStorage - support both logged in and guest users
    const cartKey = user ? `cart_${user.id}` : 'cart_guest';
    const storedCart = localStorage.getItem(cartKey);
    if (storedCart) {
      let items = JSON.parse(storedCart);
      
      let updated = false;
      items = items.map(item => {
        if (!item.image || item.image.includes('placeholder') || item.image.includes('via.placeholder')) {
          const menuItems = JSON.parse(localStorage.getItem('menuItems') || '[]');
          const menuItem = menuItems.find(menu => menu.id === item.id || menu.name === item.name);
          if (menuItem && menuItem.image) {
            updated = true;
            return { ...item, image: menuItem.image };
          }
        }
        return item;
      });
      
      if (updated) {
        localStorage.setItem(cartKey, JSON.stringify(items));
      }
      
      setCartItems(items);
      const count = items.reduce((sum, item) => sum + item.quantity, 0);
      window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { count } }));
    } else {
      window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { count: 0 } }));
    }
  }, [user]);

  const saveCart = (items) => {
    setCartItems(items);
    const cartKey = user ? `cart_${user.id}` : 'cart_guest';
    localStorage.setItem(cartKey, JSON.stringify(items));
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    window.dispatchEvent(new CustomEvent('cartUpdated', { detail: { count } }));
  };

  const updateQuantity = (id, spicyLevel, newQuantity) => {
    if (newQuantity <= 0) {
      const updated = cartItems.filter(item => !(item.id === id && (item.spicyLevel ?? 0) === (spicyLevel ?? 0)));
      saveCart(updated);
      setMessage('Đã xóa món ăn khỏi giỏ hàng');
      setTimeout(() => setMessage(''), 2000);
    } else if (newQuantity > 99) {
      setMessage('Số lượng tối đa là 99');
      setTimeout(() => setMessage(''), 2000);
    } else {
      // Kiểm tra tồn kho
      const targetItem = cartItems.find(item => item.id === id && (item.spicyLevel ?? 0) === (spicyLevel ?? 0));
      if (targetItem && targetItem.stockQuantity !== null && targetItem.stockQuantity !== undefined) {
        const otherQty = cartItems
          .filter(item => item.id === id && (item.spicyLevel ?? 0) !== (spicyLevel ?? 0))
          .reduce((sum, item) => sum + item.quantity, 0);
        if (otherQty + newQuantity > targetItem.stockQuantity) {
          setMessage(`Chỉ còn ${targetItem.stockQuantity} suất trong kho!`);
          setTimeout(() => setMessage(''), 2500);
          return;
        }
      }
      const updated = cartItems.map(item =>
        item.id === id && (item.spicyLevel ?? 0) === (spicyLevel ?? 0)
          ? { ...item, quantity: newQuantity }
          : item
      );
      saveCart(updated);
    }
  };

  const removeItem = (id, spicyLevel) => {
    const updated = cartItems.filter(item => !(item.id === id && (item.spicyLevel ?? 0) === (spicyLevel ?? 0)));
    saveCart(updated);
  };

  const getTotalPrice = () => {
    return cartItems.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const handleCheckout = () => {
    if (cartItems.length === 0) {
      setMessage('Giỏ hàng của bạn đang trống!');
      return;
    }

    // Navigate to checkout page (no login required)
    navigate('/checkout');
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND'
    }).format(price);
  };

  if (cartItems.length === 0) {
    return (
      <div className="section">
        <div className="container">
          <div className="cart">
            <h2 style={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>Giỏ Hàng Trống</h2>
            <p>Bạn chưa có món ăn nào trong giỏ hàng.</p>
            <Link to="/menu" className="btn">Xem Thực Đơn</Link>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className="section">
      <div className="container">
        <div className="cart">
          <h2 style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>Giỏ Hàng ({cartItems.length} món)</h2>
          
          {message && (
            <div style={{
              background: message.includes('thành công') ? '#e6fffa' : '#fee',
              color: message.includes('thành công') ? '#48bb78' : '#c33',
              padding: '1rem',
              borderRadius: '8px',
              marginBottom: '1.5rem',
              border: `1px solid ${message.includes('thành công') ? '#9ae6b4' : '#fcc'}`,
              textAlign: 'center',
              fontWeight: '600'
            }}>
              {message}
            </div>
          )}
          
          {cartItems.map((item) => (
            <div key={`${item.id}_${item.spicyLevel ?? 0}`} className="cart-item" style={{
              display: 'flex',
              gap: '1.5rem',
              alignItems: 'center',
              padding: '1.5rem',
              marginBottom: '1rem',
              background: 'rgba(255, 255, 255, 0.95)',
              borderRadius: '16px',
              borderBottom: '1px solid #eee',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
              transition: 'all 0.3s ease'
            }}>
              <div style={{
                flexShrink: 0,
                width: '120px',
                height: '120px',
                borderRadius: '12px',
                overflow: 'hidden',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                backgroundColor: '#f8f9fa'
              }}>
              <img 
                  src={getImageUrl(item.image)} 
                alt={item.name}
                  onError={(e) => {
                    // Fallback nếu ảnh không load được
                    e.target.src = 'https://via.placeholder.com/120x120?text=Food';
                  }}
                  style={{ 
                    width: '100%', 
                    height: '100%', 
                    objectFit: 'cover',
                    display: 'block'
                  }}
              />
              </div>
              <div className="cart-item-info" style={{ 
                flex: 1,
                minWidth: 0
              }}>
                <h3 style={{
                  marginBottom: '0.5rem',
                  fontSize: '1.25rem',
                  color: '#2d3748',
                  fontWeight: '700',
                  lineHeight: '1.4'
                }}>
                  {item.name}
                </h3>
                {item.spicyLevel && (
                  <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                    padding: '0.2rem 0.6rem', borderRadius: '20px',
                    background: `${SPICY_COLORS[item.spicyLevel]}18`,
                    border: `1px solid ${SPICY_COLORS[item.spicyLevel]}44`,
                    marginBottom: '0.4rem'
                  }}>
                    <span style={{ fontSize: '0.9rem' }}>{SPICY_EMOJIS[item.spicyLevel]}</span>
                    <span style={{ fontSize: '0.8rem', fontWeight: '600', color: SPICY_COLORS[item.spicyLevel] }}>
                      Cấp {item.spicyLevel}: {SPICY_LABELS[item.spicyLevel]}
                    </span>
                  </div>
                )}
                <p style={{
                  fontSize: '1rem',
                  color: '#667eea',
                  fontWeight: '600',
                  marginBottom: '0.25rem'
                }}>
                  {formatPrice(item.price)} / món
                </p>
                <p style={{ 
                  fontSize: '0.95rem', 
                  color: '#718096',
                  marginTop: '0.5rem'
                }}>
                  Tổng: <span style={{ color: '#2d3748', fontWeight: '600' }}>
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </p>
              </div>
              <div className="cart-item-controls" style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '1rem',
                flexShrink: 0
              }}>
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '0.75rem',
                  background: '#f8f9fa',
                  padding: '0.5rem',
                  borderRadius: '12px'
                }}>
                <button
                  className="quantity-btn"
                  onClick={() => updateQuantity(item.id, item.spicyLevel, item.quantity - 1)}
                    style={{
                      background: 'white',
                      border: '2px solid #e2e8f0',
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.1rem',
                      fontWeight: 'bold',
                      color: '#4a5568',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#667eea';
                      e.currentTarget.style.borderColor = '#667eea';
                      e.currentTarget.style.color = 'white';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'white';
                      e.currentTarget.style.borderColor = '#e2e8f0';
                      e.currentTarget.style.color = '#4a5568';
                    }}
                >
                  -
                </button>
                  <span className="quantity" style={{
                    fontWeight: 'bold',
                    minWidth: '30px',
                    textAlign: 'center',
                    fontSize: '1.1rem',
                    color: '#2d3748'
                  }}>
                    {item.quantity}
                  </span>
                <button
                  className="quantity-btn"
                  onClick={() => updateQuantity(item.id, item.spicyLevel, item.quantity + 1)}
                    style={{
                      background: 'white',
                      border: '2px solid #e2e8f0',
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.1rem',
                      fontWeight: 'bold',
                      color: '#4a5568',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#667eea';
                      e.currentTarget.style.borderColor = '#667eea';
                      e.currentTarget.style.color = 'white';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'white';
                      e.currentTarget.style.borderColor = '#e2e8f0';
                      e.currentTarget.style.color = '#4a5568';
                    }}
                >
                  +
                </button>
                </div>
                <button 
                  className="remove-btn"
                  onClick={() => removeItem(item.id, item.spicyLevel)}
                  style={{
                    background: '#ff4757',
                    color: 'white',
                    border: 'none',
                    padding: '0.5rem 1rem',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    transition: 'all 0.3s',
                    whiteSpace: 'nowrap'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#ff3742';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 8px rgba(255, 71, 87, 0.3)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#ff4757';
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  Xóa
                </button>
              </div>
            </div>
          ))}
          
          <div style={{
            background: 'linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%)',
            padding: '1.5rem',
            borderRadius: '16px',
            marginTop: '2rem',
            border: '2px solid #e2e8f0'
          }}>
            <div className="cart-total" style={{
              textAlign: 'right',
              marginBottom: '1.5rem',
              paddingBottom: '1rem',
              borderBottom: '2px solid #e2e8f0'
            }}>
              <div style={{
                fontSize: '1.1rem',
                color: '#718096',
                marginBottom: '0.5rem'
              }}>
                Tổng cộng:
              </div>
              <div style={{
                fontSize: '2rem',
                fontWeight: '800',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text'
              }}>
                {formatPrice(getTotalPrice())}
              </div>
          </div>
          
            <div style={{ 
              display: 'flex', 
              gap: '1rem', 
              justifyContent: 'center',
              flexWrap: 'wrap'
            }}>
            <button 
              onClick={handleCheckout}
                style={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '1rem 2.5rem',
                  borderRadius: '12px',
                  fontSize: '1.1rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
                  transition: 'all 0.3s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  position: 'relative',
                  overflow: 'hidden'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 8px 25px rgba(102, 126, 234, 0.6)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 4px 15px rgba(102, 126, 234, 0.4)';
                }}
              >
                <svg 
                  width="20" 
                  height="20" 
                  viewBox="0 0 24 24" 
                  fill="none" 
                  stroke="currentColor" 
                  strokeWidth="2"
                  style={{ flexShrink: 0 }}
                >
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
              Thanh Toán
            </button>
              <Link 
                to="/menu" 
                style={{
                  background: 'white',
                  color: '#667eea',
                  border: '2px solid #667eea',
                  padding: '1rem 2.5rem',
                  borderRadius: '12px',
                  fontSize: '1.1rem',
                  fontWeight: '700',
                  textDecoration: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#667eea';
                  e.currentTarget.style.color = 'white';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.3)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'white';
                  e.currentTarget.style.color = '#667eea';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                Tiếp Tục Chọn Món
            </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
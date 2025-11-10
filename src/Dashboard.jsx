import React, { useState, useEffect, useMemo } from 'react';
import { useApprovedReviews } from './useApprovedReviews'; 
import { getNormalizedReviews } from './mockData'; 

// --- Helper Component: Star Rating Display ---
const StarRating = ({ rating }) => {
    const fullStars = Math.floor(rating);
    let stars = [];
    for (let i = 0; i < 5; i++) {
        stars.push(
            <span key={i} style={{ color: i < fullStars ? 'gold' : 'lightgray' }}>
                ★
            </span>
        );
    }
    return <div style={{ display: 'inline-block' }}>{stars}</div>;
};

// --- MAIN DASHBOARD COMPONENT ---
export function Dashboard() {
    const [reviews, setReviews] = useState([]); 
    const [loading, setLoading] = useState(true);
    const [filterRating, setFilterRating] = useState(0); 
    const { approvedIds, toggleApproval } = useApprovedReviews();

    // 1. Load data directly from the bundle
    useEffect(() => {
        try {
            const data = getNormalizedReviews();
            setReviews(data);
        } catch (e) {
            console.error("Error loading static data:", e);
            setReviews([]);
        } finally {
            setLoading(false);
        }
    }, []); 

    // 2. Filter and Sort Logic (unchanged)
    const filteredAndSortedReviews = useMemo(() => {
        let sorted = [...reviews].sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at));
        
        if (filterRating > 0) {
            sorted = sorted.filter(r => r.overall_rating <= filterRating);
        }
        return sorted;
    }, [reviews, filterRating]);

    // Inside client/src/Dashboard.jsx, within the Dashboard function:

    // 3. Heatmap Data Calculation
    const heatmapData = useMemo(() => {
        const propertyScores = {};
        const categories = new Set();
        
        if (reviews.length === 0) return { scores: {}, categories: [] };

        reviews.forEach(review => {
            const { listing_id, listing_name, category_ratings } = review;

            if (!propertyScores[listing_id]) {
                propertyScores[listing_id] = { name: listing_name, counts: {}, totals: {} };
            }

            category_ratings.forEach(cat => {
                categories.add(cat.category);
                const categoryKey = cat.category;
                const rating = cat.rating;

                // Accumulate totals and counts
                propertyScores[listing_id].totals[categoryKey] = 
                    (propertyScores[listing_id].totals[categoryKey] || 0) + rating;
                propertyScores[listing_id].counts[categoryKey] = 
                    (propertyScores[listing_id].counts[categoryKey] || 0) + 1;
            });
        });

        // Final calculation of averages (1-5 scale)
        const finalHeatmapData = Object.keys(propertyScores).map(id => {
            const property = propertyScores[id];
            const avgScores = { propertyId: id, name: property.name };

            categories.forEach(category => {
                const total = property.totals[category] || 0;
                const count = property.counts[category] || 0;
                
                // Calculate average, rounding to two decimal places
                avgScores[category] = count > 0 ? (total / count).toFixed(2) : 'N/A';
            });
            return avgScores;
        });

        return {
            data: finalHeatmapData,
            categories: Array.from(categories)
        };
    }, [reviews]);
    
    // DEBUG: console.log(heatmapData); // Uncomment this line to view the structure in the console
    
    // ... rest of the component ...

    if (loading) return <div className="loading-container">Loading Flex Insights...</div>;

    // --- RENDER DASHBOARD ---
    return (
        <div className="dashboard-container">
            <h2>📊 Flex Insights Dashboard</h2>
            
            <div className="filter-container">
                <label htmlFor="rating-filter">Filter by Rating: </label>
                <select id="rating-filter" value={filterRating} onChange={(e) => setFilterRating(Number(e.target.value))}>
                    <option value={0}>Show All Ratings</option>
                    <option value={3}>3 Stars or Less (Issues)</option>
                    <option value="2">2 Stars or Less (Critical)</option>
                </select>
            </div>

            {/* HEATMAP VISUALIZATION TABLE */}
    <div style={{ marginTop: '30px', marginBottom: '30px', border: '1px solid #ddd', borderRadius: '8px', padding: '15px' }}>
        <h3>Property Performance Heatmap (Average Category Score)</h3>
        <p style={{ fontSize: '0.9em', color: '#555' }}>Scores are calculated on a 1-5 scale. Lower scores indicate recurring issues.</p>
        
        <div className="table-responsive-wrapper">
            <table style={{ minWidth: '800px' }}>
                <thead>
                    <tr style={{ backgroundColor: '#f4f7f6' }}>
                        <th style={{ minWidth: '200px' }}>Property Name</th>
                        {heatmapData.categories.map(cat => (
                            <th key={cat}>{cat}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {heatmapData.data.map(property => (
                        <tr key={property.propertyId}>
                            <td>{property.name}</td>
                            {heatmapData.categories.map(cat => {
                                const score = parseFloat(property[cat]);
                                let color = 'white';

                                if (!isNaN(score)) {
                                    if (score < 3.0) color = '#f8d7da'; // Light Red (Critical)
                                    else if (score < 4.0) color = '#fff3cd'; // Light Yellow (Warning)
                                    else color = '#d4edda'; // Light Green (Good)
                                }
                                
                                return (
                                    <td key={cat} style={{ backgroundColor: color, fontWeight: 'bold' }}>
                                        {property[cat] === 'N/A' ? '—' : property[cat]}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    </div>
            
            <h3>Review Management ({filteredAndSortedReviews.length} Reviews)</h3>
            
            <div className="table-responsive-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>Property</th>
                            <th>Rating</th>
                            <th>Date</th>
                            <th>Snippet</th>
                            <th>LIVE on Site</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredAndSortedReviews.map(review => {
                            const isApproved = approvedIds.includes(review.id);
                            const rowStyle = review.overall_rating <= 3 ? { backgroundColor: '#ffebee' } : {};

                            return (
                                <tr key={review.id} style={rowStyle}>
                                    <td data-label="Property">{review.listing_name}</td>
                                    <td data-label="Rating"><StarRating rating={review.overall_rating} /></td>
                                    <td data-label="Date">{new Date(review.submitted_at).toLocaleDateString()}</td>
                                    <td data-label="Snippet">{review.public_review.substring(0, 70)}...</td>
                                    <td data-label="LIVE on Site">
                                        <input 
                                            type="checkbox"
                                            checked={isApproved}
                                            onChange={() => toggleApproval(review.id)}
                                            className="review-toggle"
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
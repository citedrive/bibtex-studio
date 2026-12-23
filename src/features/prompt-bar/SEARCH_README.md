# Search Functionality Documentation

## 🔍 Overview

The prompt-bar now includes comprehensive search functionality that integrates with **CrossRef API** for academic articles and **Google Books API** for books. This allows users to search for and import references directly into their projects.

## 🚀 Features

### Search Types
- **Article Search**: Academic papers, journals, conference proceedings via CrossRef
- **Book Search**: Books, chapters, monographs via Google Books API
- **DOI Search**: Direct lookup by DOI identifier
- **ISBN Search**: Direct lookup by ISBN (10 or 13 digit)
- **Smart Search**: Auto-detection of search type based on input format

### API Integrations

#### CrossRef API
- **Endpoint**: `https://api.crossref.org/works`
- **Features**: 
  - Full-text search across academic literature
  - DOI-based direct lookup
  - Rich metadata including authors, publication dates, journals
  - Publisher information and citation data

#### Google Books API
- **Endpoint**: `https://www.googleapis.com/books/v1/volumes`
- **Features**:
  - Full-text search across Google's book database
  - ISBN-based direct lookup
  - Publisher information, publication dates
  - Author details and book metadata

## 🏗️ Architecture

### Components

#### `searchApi.ts`
Core API integration module with functions:
- `searchArticles(query, limit)` - Search academic articles
- `searchBooks(query, limit)` - Search books
- `searchByDOI(doi)` - Direct DOI lookup
- `searchByISBN(isbn)` - Direct ISBN lookup

#### `useSearch.ts`
Custom React hook for search state management:
```typescript
const {
  results,
  loading,
  error,
  hasSearched,
  performSearch,
  smartSearch,
  clearResults
} = useSearch();
```

#### Enhanced Components
- **SearchResults**: Displays search results with rich formatting
- **OnlineSearchInput**: Search input with context switching
- **DialogContent**: Integrated search dialog management

### Smart Search Detection

The system automatically detects search intent:

```typescript
// DOI detection
if (query.match(/^(https?:\/\/)?(dx\.)?doi\.org\/|^10\./)) {
  // Perform DOI lookup
}

// ISBN detection  
if (query.match(/^(?:\d{9}[\dXx]|\d{13})$/)) {
  // Perform ISBN lookup
}

// Default to contextual search (articles/books)
```

## 📱 User Experience

### Search Flow
1. **Input**: User enters search term
2. **Context**: Choose between "articles" or "books"
3. **Detection**: System auto-detects DOI/ISBN if applicable
4. **Search**: API call to appropriate service
5. **Results**: Formatted display with metadata
6. **Selection**: User can select and import references

### Search Contexts
- **Articles**: Searches CrossRef for academic papers
- **Books**: Searches Google Books for publications

### Result Display

#### Article Results
```
📄 Paper Title
   Authors (italic)
   Journal Name Vol. X No. Y, pp. XX-YY (Year)
   DOI: 10.xxxx/xxxxx
```

#### Book Results
```
📚 Book Title  
   Authors (italic)
   Publisher (Originally published: Year) - Year
   ISBN: 978-XXXXXXXXX
```

## 🔧 API Configuration

### CrossRef API
- **Rate Limiting**: Follows CrossRef guidelines
- **User Agent**: `CiteDrive/1.0 (mailto:support@citedrive.com)`
- **Politeness**: Includes appropriate headers for API courtesy

### Google Books API
- **No API Key Required**: Uses public API endpoints
- **Rate Limiting**: Standard Google API limits apply
- **Results**: Limited to 10 results per query for performance

## 🎯 Usage Examples

### Basic Search
```typescript
// In component
const { smartSearch, results, loading } = useSearch();

// Perform search
smartSearch("machine learning", "articles");
```

### Direct DOI Lookup
```typescript
// User enters: "10.1038/nature12373"
// System automatically detects DOI and calls searchByDOI()
```

### Direct ISBN Lookup
```typescript
// User enters: "978-0-123456-78-9"
// System automatically detects ISBN and calls searchByISBN()
```

## 🚨 Error Handling

### Network Errors
- Graceful fallback with user-friendly messages
- Retry suggestions for failed requests
- Clear error state management

### API Errors
- CrossRef API errors (404, rate limiting)
- Google Books API errors
- Malformed query handling

### User Feedback
- Loading states with context ("Searching articles...")
- Error messages with actionable advice
- Empty state handling ("No articles found")

## 🔄 State Management

### Search State
```typescript
interface UseSearchState {
  results: (ArticleSearchResult | BookSearchResult)[];
  loading: boolean;
  error: string | null;
  hasSearched: boolean;
}
```

### Result Types
```typescript
interface ArticleSearchResult {
  id: string;
  title: string;
  author: string;
  date: string;
  publisher: string;
  journal: string;
  volume: string;
  pages: string;
  number: string;
  doi: string;
}

interface BookSearchResult {
  id: string;
  title: string;
  author: string;
  date: string;
  origDate: string;
  publisher: string;
  isbn: string;
}
```

## 🎨 Styling & UX

### Interactive Elements
- Hover effects on search results
- Loading spinners with context
- Smooth transitions between states
- Responsive design for all screen sizes

### Visual Hierarchy
- Clear typography for titles and metadata
- Color coding for different information types
- Consistent spacing and alignment
- Accessible contrast ratios

## 🚀 Performance Optimizations

### API Calls
- Debounced search input (if needed)
- Request cancellation for rapid searches
- Efficient error boundaries

### Rendering
- Optimized list rendering for search results
- Memoized components where appropriate
- Lazy loading of search functionality

## 🔮 Future Enhancements

### Planned Features
- [ ] Search history and suggestions
- [ ] Advanced search filters (date range, publication type)
- [ ] Bulk import of search results
- [ ] Custom API key configuration
- [ ] Offline search cache
- [ ] Search result export (BibTeX, EndNote, etc.)

### API Expansions
- [ ] arXiv integration for preprints
- [ ] PubMed integration for medical literature
- [ ] Semantic Scholar integration for AI/CS papers
- [ ] Custom institutional repository support

## 🐛 Troubleshooting

### Common Issues

#### "No results found"
- Check spelling and try synonyms
- Adjust search terms (broader or more specific)
- Switch between article/book contexts

#### API Errors
- Check internet connection
- Try again after a moment (rate limiting)
- Report persistent issues

#### DOI/ISBN Not Found
- Verify identifier format
- Check for typos in the identifier
- Try alternative search terms

### Debug Mode
Set `localStorage.debug = 'search'` to enable detailed logging.

---

## 🎉 Summary

The search functionality transforms the prompt-bar into a powerful research tool, enabling seamless discovery and import of academic and literary references. With smart detection, comprehensive error handling, and intuitive UX, users can efficiently build their reference libraries directly within the application.


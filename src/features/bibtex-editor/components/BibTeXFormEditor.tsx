import  { useEffect, useMemo, useState, useRef } from 'react';
import { Input } from '../../../components/formField/Input';
import { Label } from '../../../components/formField/Label';
import Select from '../../../components/select/Select';
import { Button, IconButton } from '../../../components/button/Button';
import { bibtexToJson, jsonToBibtexString,  getFieldsForEntryType, formatBibTeX } from '../utils';
import type { BibTeXEntry } from '../types';
import { useStore } from '@nanostores/react';
import { bibtexModeStore } from '../../../core/stores/bibtexModeStore';


interface BibTeXFormEditorProps {
  bibtexValue: string;
  onChange: (newBibtex: string) => void;
}

interface NameField {
  firstname: string;
  lastname: string;
}

interface FormField {
  key: string;
  value: string;
  isArray?: boolean;
  values?: string[];
  isNameField?: boolean;
  names?: NameField[];
  isTagsField?: boolean;
  tags?: string[];
}

// Common BibTeX entry types
const BIBTEX_ENTRY_TYPES = [
  { value: 'article', label: 'Article' },
  { value: 'book', label: 'Book' },
  { value: 'inproceedings', label: 'In Proceedings' },
  { value: 'inbook', label: 'In Book' },
  { value: 'booklet', label: 'Booklet' },
  { value: 'conference', label: 'Conference' },
  { value: 'incollection', label: 'In Collection' },
  { value: 'manual', label: 'Manual' },
  { value: 'mastersthesis', label: 'Master\'s Thesis' },
  { value: 'misc', label: 'Misc' },
  { value: 'phdthesis', label: 'PhD Thesis' },
  { value: 'proceedings', label: 'Proceedings' },
  { value: 'techreport', label: 'Technical Report' },
  { value: 'unpublished', label: 'Unpublished' },
];

// BibLaTeX additional entry types
const BIBLATEX_ENTRY_TYPES = [
  { value: 'online', label: 'Online' },
  { value: 'collection', label: 'Collection' },
  { value: 'incollection', label: 'In Collection' },
  { value: 'inreference', label: 'In Reference' },
  { value: 'mvbook', label: 'Multi Volume Book' },
  { value: 'mvcollection', label: 'Multi Volume Collection' },
  { value: 'mvreference', label: 'Multi Volume Reference' },
  { value: 'patent', label: 'Patent' },
  { value: 'report', label: 'Report' },
  { value: 'set', label: 'Set' },
  { value: 'software', label: 'Software' },
  { value: 'dataset', label: 'Dataset' },
];

// Common BibTeX fields to display in a nice order
const COMMON_FIELDS = [
  'author',
  'title',
  'year',
  'journal',
  'booktitle',
  'publisher',
  'volume',
  'number',
  'pages',
  'editor',
  'series',
  'address',
  'month',
  'note',
  'url',
  'doi',
  'isbn',
  'issn',
  'keywords',
  'abstract',
];

// Fields that should be treated as arrays (multiple values)
const ARRAY_FIELDS = ['author', 'editor'];

// Fields that should be treated as name fields (firstname/lastname pairs)
const NAME_FIELDS = ['author', 'editor'];

// Helper function to parse a name string into firstname and lastname
// Handles both "Firstname Lastname" and "Lastname, Firstname" formats
function parseName(name: string): NameField {
  const trimmed = name.trim();
  if (!trimmed) return { firstname: '', lastname: '' };
  
  // Check if comma is present (Lastname, Firstname format)
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map(p => p.trim());
    if (parts.length >= 2) {
      return {
        lastname: parts[0] || '',
        firstname: parts[1] || '',
      };
    }
  }
  
  // Otherwise parse as "Firstname Lastname"
  const parts = trimmed.split(/\s+/);
  if (parts.length === 0) return { firstname: '', lastname: '' };
  if (parts.length === 1) return { firstname: '', lastname: parts[0] };
  
  const lastname = parts[parts.length - 1];
  const firstname = parts.slice(0, -1).join(' ');
  return { firstname, lastname };
}

// Helper function to format name fields into a string
// Uses "Lastname, Firstname" format as standard
function formatName(field: NameField): string {
  if (field.lastname && field.firstname) {
    return `${field.lastname}, ${field.firstname}`;
  }
  return field.lastname || field.firstname || '';
}

function normalizeParsedEntry(entry: BibTeXEntry): string {
  return JSON.stringify(
    Object.keys(entry)
      .sort()
      .reduce<Record<string, string | undefined>>((normalized, key) => {
        normalized[key] = entry[key];
        return normalized;
      }, {}),
  );
}

export default function BibTeXFormEditor({
  bibtexValue,
  onChange,
}: BibTeXFormEditorProps) {
  const [entryType, setEntryType] = useState<string>('article');
  const [citationKey, setCitationKey] = useState<string>('');
  const [fields, setFields] = useState<FormField[]>([]);
  const [isCustomType, setIsCustomType] = useState<boolean>(false);
  const [customEntryType, setCustomEntryType] = useState<string>('');
  const [showAddFieldDropdown, setShowAddFieldDropdown] = useState(false);
  const isInitialized = useRef(false);
  const isInternalUpdate = useRef(false);
  const addFieldRef = useRef<HTMLDivElement>(null);
  
  const isBibLaTeX = useStore(bibtexModeStore);
  
  // Get available entry types based on mode
  const availableEntryTypes = useMemo(() => {
    if (isBibLaTeX) {
      // Combine both BibTeX and BibLaTeX types, remove duplicates
      const allTypes = [...BIBTEX_ENTRY_TYPES, ...BIBLATEX_ENTRY_TYPES];
      const uniqueTypes = Array.from(
        new Map(allTypes.map(type => [type.value, type])).values()
      );
      return uniqueTypes.sort((a, b) => a.label.localeCompare(b.label));
    }
    return BIBTEX_ENTRY_TYPES;
  }, [isBibLaTeX]);

  // Parse BibTeX to extract fields - only when bibtexValue changes from parent
  useEffect(() => {
    // Skip if this update was triggered by our own onChange
    if (isInternalUpdate.current) {
      isInternalUpdate.current = false;
      return;
    }
    
    if (!bibtexValue.trim()) {
      setEntryType('article');
      setCitationKey('');
      setIsCustomType(false);
      setCustomEntryType('');
      setFields(
        [...getFieldsForEntryType('article').map((field) => field.name), 'keywords'].map((name) =>
          createInitializedField(name),
        ),
      );
      isInitialized.current = true;
      return;
    }

    const parsed = bibtexToJson(bibtexValue);
    if (!parsed) return;

    const { citationKey: key, entryType: type, ...restFields } = parsed;
    
    // Check if entry type is in the standard list
    const typeInList = availableEntryTypes.some(t => t.value === type);
    setIsCustomType(!typeInList && !!type);
    
    if (typeInList || !type) {
      setEntryType(type || 'article');
      setCustomEntryType('');
    } else {
      setEntryType(type);
      setCustomEntryType(type);
    }
    setCitationKey(key || '');
    
    // Convert to field array, excluding reserved fields
    const fieldArray = Object.entries(restFields)
      .filter(([key]) => !['type', 'citationKey', 'entryType'].includes(key))
      .map(([key, value]) => {
        const stringValue = value || '';
        const isArray = ARRAY_FIELDS.includes(key.toLowerCase());
        const isNameField = NAME_FIELDS.includes(key.toLowerCase());
        const isKeywordsField = key.toLowerCase() === 'keywords';
        
        // Handle keywords as tags
        if (isKeywordsField) {
          if (stringValue) {
            // Split by comma, semicolon, or " and "
            const tags = stringValue
              .split(/[,;]| and /i)
              .map(t => t.trim())
              .filter(t => t.length > 0);
            // Always keep an empty tag at the end for typing
            return {
              key,
              value: stringValue,
              isTagsField: true,
              tags: [...tags, ''],
            };
          }
          // Start with one empty tag for typing
          return {
            key,
            value: '',
            isTagsField: true,
            tags: [''],
          };
        }
        
        // Handle array fields
        if (isArray && stringValue) {
          const values = stringValue.split(' and ').map(v => v.trim());
          
          // Handle name fields (author, editor) with firstname/lastname structure
          if (isNameField && values.length > 0) {
            const names = values.map(parseName);
            return {
              key,
              value: stringValue,
              isArray: true,
              isNameField: true,
              names,
            };
          }
          
          // Regular array fields
          return {
            key,
            value: stringValue,
            isArray: true,
            values,
            isNameField: false,
            names: undefined,
          };
        }
        
        // Handle single name field (convert to array format)
        if (isNameField && stringValue) {
          const name = parseName(stringValue);
          return {
            key,
            value: stringValue,
            isArray: true,
            isNameField: true,
            names: [name],
          };
        }
        
        // Initialize empty name fields
        if (isNameField && !stringValue) {
          return {
            key,
            value: '',
            isArray: true,
            isNameField: true,
            names: [{ firstname: '', lastname: '' }],
          };
        }
        
        // Initialize empty array fields
        if (isArray && !stringValue) {
          return {
            key,
            value: '',
            isArray: true,
            isNameField: false,
            names: undefined,
            values: [''],
          };
        }
        
        return {
          key,
          value: stringValue,
          isArray: isArray,
          isNameField: false,
          names: undefined,
          values: undefined,
        };
      })
      .sort((a, b) => {
        // Sort: common fields first, then alphabetically
        const aIndex = COMMON_FIELDS.indexOf(a.key);
        const bIndex = COMMON_FIELDS.indexOf(b.key);
        if (aIndex !== -1 && bIndex === -1) return -1;
        if (aIndex === -1 && bIndex !== -1) return 1;
        if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
        return a.key.localeCompare(b.key);
      });
    
    setFields(fieldArray);
    isInitialized.current = true;
  }, [bibtexValue, availableEntryTypes]);

  // Generate BibTeX from form state
  const generateBibTeX = useMemo(() => {
    const fieldObj: Record<string, string> = {};
    fields.forEach(field => {
      if (!field.key) return;
      
      // Handle name fields (author, editor) with firstname/lastname structure
      if (field.isNameField && field.names) {
        const names = field.names
          .filter(name => name.firstname.trim() || name.lastname.trim())
          .map(formatName)
          .join(' and ');
        if (names) fieldObj[field.key] = names;
      } 
      // Handle tags fields (keywords) - join with commas (exclude last empty tag)
      else if (field.isTagsField && field.tags) {
        const tags = field.tags.slice(0, -1).filter(t => t.trim()).join(',');
        if (tags) fieldObj[field.key] = tags;
      }
      // Handle regular array fields
      else if (field.isArray && field.values) {
        const values = field.values.filter(v => v.trim()).join(' and ');
        if (values) fieldObj[field.key] = values;
      }
      // Handle regular single fields
      else if (field.value.trim()) {
        fieldObj[field.key] = field.value;
      }
    });

    const entry = {
      citationKey,
      entryType: isCustomType ? customEntryType : entryType,
      ...fieldObj,
    };

    try {
      return formatBibTeX(jsonToBibtexString(entry));
    } catch {
      return '';
    }
  }, [citationKey, entryType, customEntryType, isCustomType, fields]);

  // Update parent when form changes - but only after initialization
  useEffect(() => {
    if (!isInitialized.current || !generateBibTeX) return;

    const parsedGenerated = bibtexToJson(generateBibTeX);
    const parsedCurrent = bibtexToJson(bibtexValue);
    const contentUnchanged =
      parsedGenerated &&
      parsedCurrent &&
      normalizeParsedEntry(parsedGenerated) === normalizeParsedEntry(parsedCurrent);

    if (contentUnchanged && generateBibTeX === bibtexValue) {
      return;
    }

    // Keep bibtex-tidy formatting even when only whitespace or field order changed.
    isInternalUpdate.current = true;
    onChange(generateBibTeX);
  }, [generateBibTeX, onChange, bibtexValue]);

  const handleFieldChange = (index: number, value: string) => {
    const newFields = [...fields];
    newFields[index] = { ...newFields[index], value };
    setFields(newFields);
  };

  const handleArrayFieldChange = (index: number, valueIndex: number, value: string) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.values) {
      const newValues = [...field.values];
      newValues[valueIndex] = value;
      field.values = newValues;
      // Update the main value to be the joined version
      field.value = newValues.filter(v => v.trim()).join(' and ');
    }
    setFields(newFields);
  };

  const addArrayFieldValue = (index: number) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.values) {
      field.values = [...field.values, ''];
      field.value = field.values.filter(v => v.trim()).join(' and ');
    }
    setFields(newFields);
  };

  const addNameFieldValue = (index: number) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.names) {
      field.names = [...field.names, { firstname: '', lastname: '' }];
      const names = field.names.map(formatName);
      field.value = names.filter(v => v.trim()).join(' and ');
    }
    setFields(newFields);
  };

  const handleNameFieldChange = (index: number, nameIndex: number, fieldType: 'firstname' | 'lastname', value: string) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.names) {
      const newNames = [...field.names];
      newNames[nameIndex] = { ...newNames[nameIndex], [fieldType]: value };
      field.names = newNames;
      const names = newNames.map(formatName);
      field.value = names.filter(v => v.trim()).join(' and ');
    }
    setFields(newFields);
  };

  const removeArrayFieldValue = (index: number, valueIndex: number) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.values && field.values.length > 1) {
      field.values = field.values.filter((_, i) => i !== valueIndex);
      field.value = field.values.filter(v => v.trim()).join(' and ');
    }
    setFields(newFields);
  };

  const removeNameFieldValue = (index: number, nameIndex: number) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.names && field.names.length > 1) {
      field.names = field.names.filter((_, i) => i !== nameIndex);
      const names = field.names.map(formatName);
      field.value = names.filter(v => v.trim()).join(' and ');
    }
    setFields(newFields);
  };

  const addTag = (index: number) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.tags) {
      const lastTag = field.tags[field.tags.length - 1];
      // If last tag has content, it becomes a real tag, add new empty tag
      if (lastTag && lastTag.trim()) {
        // The current last tag becomes a real tag
        // Add a new empty tag at the end
        field.tags = [...field.tags, ''];
        // Update value with all tags except the last empty one
        const realTags = field.tags.slice(0, -1).filter(t => t.trim());
        field.value = realTags.join(',');
      }
    }
    setFields(newFields);
  };

  const removeTag = (index: number, tagIndex: number) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.tags && field.tags.length > 0) {
      // Don't remove the last tag if it's the only one (it's the input field)
      if (field.tags.length === 1) return;
      
      // Remove the tag
      const filteredTags = field.tags.filter((_, i) => i !== tagIndex);
      
      // Ensure we always have at least one empty tag at the end
      field.tags = filteredTags.length > 0 && filteredTags[filteredTags.length - 1] === ''
        ? filteredTags
        : [...filteredTags, ''];
      
      // Update value with all tags except the last empty one
      const realTags = field.tags.slice(0, -1).filter(t => t.trim());
      field.value = realTags.join(',');
    }
    setFields(newFields);
  };

  const handleTagChange = (index: number, tagIndex: number, value: string) => {
    const newFields = [...fields];
    const field = newFields[index];
    if (field.tags) {
      const newTags = [...field.tags];
      newTags[tagIndex] = value;
      field.tags = newTags;
      // Update value with all tags except the last empty one
      const realTags = newTags.slice(0, -1).filter(t => t.trim());
      field.value = realTags.join(',');
    }
    setFields(newFields);
  };

  const handleKeyChange = (index: number, value: string) => {
    const newFields = [...fields];
    newFields[index] = { ...newFields[index], key: value };
    setFields(newFields);
  };

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };


  const handleEntryTypeChange = (newType: string) => {
    setEntryType(newType);
    setIsCustomType(false);
    setCustomEntryType('');
    
    // Get suggested fields for the new entry type
    const suggestedFields = getFieldsForEntryType(newType);
    const suggestedFieldNames = new Set(suggestedFields.map(f => f.name));
    
    // Also allow common fields that are generally useful across entry types
    const commonFields = new Set(['author', 'title', 'year', 'month', 'note', 'keywords', 'abstract', 'url', 'doi']);
    
    // Filter existing fields to only keep those relevant to the new entry type
    const relevantFields = fields.filter(field => {
      const fieldKey = field.key.toLowerCase();
      return suggestedFieldNames.has(fieldKey) || commonFields.has(fieldKey);
    });
    
    // Get field keys we already have
    const existingFieldKeys = new Set(relevantFields.map(f => f.key).filter(Boolean));
    
    // Add missing suggested fields
    const fieldsToAdd: FormField[] = [];
    suggestedFields.forEach((field) => {
      if (!existingFieldKeys.has(field.name)) {
        fieldsToAdd.push(createInitializedField(field.name));
      }
    });

    // Combine relevant fields with new fields
    const combinedFields = [...relevantFields, ...fieldsToAdd];
    
    // Sort by: suggested fields first (in their suggested order), then others alphabetically
    const suggestedFieldNamesList = suggestedFields.map(f => f.name);
    combinedFields.sort((a, b) => {
      const aIndex = suggestedFieldNamesList.indexOf(a.key);
      const bIndex = suggestedFieldNamesList.indexOf(b.key);
      
      if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
      if (aIndex !== -1) return -1;
      if (bIndex !== -1) return 1;
      return a.key.localeCompare(b.key);
    });
    
    setFields(combinedFields);
  };


  // Get available fields to add (not yet in the form)
  const availableFieldsToAdd = useMemo(() => {
    const currentEntryType = isCustomType ? customEntryType : entryType;
    const suggestedFields = getFieldsForEntryType(currentEntryType);
    const existingFieldKeys = new Set(fields.map(f => f.key).filter(Boolean));
    
    // Get suggested fields that are not yet in the form
    const suggestedToAdd = suggestedFields
      .filter(f => !existingFieldKeys.has(f.name))
      .map(f => ({ 
        value: f.name, 
        label: `${f.name}${f.required ? ' *' : ''}` 
      }));
    
    // Also include common fields that might not be in the entry type list
    const allCommonFields = COMMON_FIELDS.map(name => ({
      value: name,
      label: name
    }));
    
    // Combine, remove duplicates, and exclude fields already in the form
    const allOptions = [...suggestedToAdd, ...allCommonFields].filter(
      (field, index, self) => 
        index === self.findIndex((f) => f.value === field.value) &&
        !existingFieldKeys.has(field.value)
    );
    
    return allOptions;
  }, [entryType, customEntryType, isCustomType, fields]);

  // Helper function to create a properly initialized field based on its type
  const createInitializedField = (fieldName: string): FormField => {
    const isArray = ARRAY_FIELDS.includes(fieldName.toLowerCase());
    const isNameField = NAME_FIELDS.includes(fieldName.toLowerCase());
    const isKeywordsField = fieldName.toLowerCase() === 'keywords';
    
    // Handle keywords as tags
    if (isKeywordsField) {
      return {
        key: fieldName,
        value: '',
        isTagsField: true,
        tags: [''],
      };
    }
    
    // Handle name fields (author, editor) with firstname/lastname structure
    if (isNameField) {
      return {
        key: fieldName,
        value: '',
        isArray: true,
        isNameField: true,
        names: [{ firstname: '', lastname: '' }],
      };
    }
    
    // Handle other array fields
    if (isArray) {
      return {
        key: fieldName,
        value: '',
        isArray: true,
        values: [''],
      };
    }
    
    // Regular single field
    return {
      key: fieldName,
      value: '',
    };
  };

  const addFieldWithSuggestion = (fieldName: string) => {
    if (!fieldName || fields.some(f => f.key === fieldName)) return;
    
    const newField = createInitializedField(fieldName);
    setFields([...fields, newField]);
    setShowAddFieldDropdown(false);
  };

  const addEmptyField = () => {
    setFields([...fields, { key: '', value: '' }]);
    setShowAddFieldDropdown(false);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (addFieldRef.current && !addFieldRef.current.contains(event.target as Node)) {
        setShowAddFieldDropdown(false);
      }
    };

    if (showAddFieldDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showAddFieldDropdown]);

  return (
    <div style={{ padding: '16px', height: '100%', overflow: 'auto' }}>
      {/* Entry Type and Citation Key */}
      <div style={{ marginBottom: '16px' }}>
        <Label id="entryType" label="Entry Type" />
        <Select
          inputId="entryType"
          options={availableEntryTypes}
          value={isCustomType 
            ? { value: customEntryType, label: customEntryType }
            : availableEntryTypes.find(type => type.value === entryType) || availableEntryTypes[0]
          }
          isCreatable={true}
          isSearchable={true}
          width="100%"
          onCreateOption={(inputValue: string) => {
            setIsCustomType(true);
            setCustomEntryType(inputValue);
            setEntryType(inputValue);
            
            // Try to scaffold if there are fields for this type
            const suggestedFields = getFieldsForEntryType(inputValue);
            if (suggestedFields.length > 0) {
              const suggestedFieldNames = new Set(suggestedFields.map(f => f.name));
              
              // Also allow common fields that are generally useful across entry types
              const commonFields = new Set(['author', 'title', 'year', 'month', 'note', 'keywords', 'abstract', 'url', 'doi']);
              
              // Filter existing fields to only keep those relevant to the new entry type
              const relevantFields = fields.filter(field => {
                const fieldKey = field.key.toLowerCase();
                return suggestedFieldNames.has(fieldKey) || commonFields.has(fieldKey);
              });
              
              const existingFieldKeys = new Set(relevantFields.map(f => f.key).filter(Boolean));
              
              const fieldsToAdd: FormField[] = [];
              suggestedFields.forEach((field) => {
                if (!existingFieldKeys.has(field.name)) {
                  fieldsToAdd.push(createInitializedField(field.name));
                }
              });

              if (fieldsToAdd.length > 0 || relevantFields.length < fields.length) {
                const combinedFields = [...relevantFields, ...fieldsToAdd];
                
                const suggestedFieldNamesList = suggestedFields.map(f => f.name);
                combinedFields.sort((a, b) => {
                  const aIndex = suggestedFieldNamesList.indexOf(a.key);
                  const bIndex = suggestedFieldNamesList.indexOf(b.key);
                  
                  if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
                  if (aIndex !== -1) return -1;
                  if (bIndex !== -1) return 1;
                  return a.key.localeCompare(b.key);
                });
                
                setFields(combinedFields);
              }
            }
          }}
          onChange={(option) => {
            if (!option) return;
            const value = Array.isArray(option) ? option[0]?.value : (option as { value: string })?.value || '';
            const matchingType = availableEntryTypes.find(t => t.value === value);
            
            if (matchingType) {
              setIsCustomType(false);
              setCustomEntryType('');
              handleEntryTypeChange(matchingType.value);
            }
          }}
          placeholder="Select or type entry type..."
          size="lg"
        />
        {isCustomType && (
          <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--clr-text-muted)' }}>
            Custom entry type: {customEntryType}
          </div>
        )}
      </div>

      <div style={{ marginBottom: '16px' }}>
        <Label id="citationKey" label="Citation Key" />
        <Input
          id="citationKey"
          type="text"
          size="md"
          value={citationKey}
          onChange={(e) => setCitationKey(e.target.value)}
        />
      </div>

      {/* Fields */}
      <div style={{ marginBottom: '8px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>
          Fields
        </h3>
      </div>

      {fields.map((field, index) => {
        
        return (
          <div key={index}>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                marginBottom: '12px',
                alignItems: 'flex-start',
              }}
            >
              <div style={{ flex: '0 0 150px' }}>
                <Input
                  id={`field-key-${index}`}
                  type="text"
                  size="sm"
                  value={field.key}
                  onChange={(e) => handleKeyChange(index, e.target.value)}
                  placeholder="Field name"
                />
              </div>
              
              {/* Name fields with firstname/lastname structure */}
              {field.isNameField && field.names ? (
                <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {field.names.map((name, nameIndex) => (
                    <div key={nameIndex} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Input
                        id={`field-firstname-${index}-${nameIndex}`}
                        type="text"
                        size="sm"
                        value={name.firstname}
                        onChange={(e) => handleNameFieldChange(index, nameIndex, 'firstname', e.target.value)}
                        placeholder="First Name"
                        style={{ flex: 1 }}
                      />
                      <Input
                        id={`field-lastname-${index}-${nameIndex}`}
                        type="text"
                        size="sm"
                        value={name.lastname}
                        onChange={(e) => handleNameFieldChange(index, nameIndex, 'lastname', e.target.value)}
                        placeholder="Last Name"
                        style={{ flex: 1 }}
                      />
                      {field.names && field.names.length > 1 && (
                        <IconButton
                          label="Remove"
                          size="md"
                          onClick={() => removeNameFieldValue(index, nameIndex)}
                          icon={
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 15 15"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                                fill="currentColor"
                                fillRule="evenodd"
                                clipRule="evenodd"
                              />
                            </svg>
                          }
                        />
                      )}
                    </div>
                  ))}
                  <Button
                    size="sm"
                    label={`Add ${field.key}`}
                    onClick={() => addNameFieldValue(index)}
                  />
                </div>
              ) : field.isTagsField && field.tags ? (
                /* Tags fields (keywords) */
                <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {/* Display all tags as chips (excluding last empty tag) */}
                  {(() => {
                    if (!field.tags || field.tags.length === 0) return null;
                    
                    // Check if there are any real tags (excluding the last empty one)
                    const hasRealTags = field.tags.some((tag, idx) => !(idx === field.tags!.length - 1 && !tag.trim()));
                    
                    if (!hasRealTags) return null;
                    
                    return (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '4px' }}>
                        {field.tags.map((tag, tagIndex) => {
                          // Only show if it's not the last empty tag
                          const isLastTag = tagIndex === field.tags!.length - 1;
                          if (isLastTag && !tag.trim()) {
                            return null;
                          }
                          
                          return (
                            <div
                              key={tagIndex}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 8px',
                                background: 'var(--clr-background-light)',
                                border: '1px solid var(--clr-border)',
                                borderRadius: 'var(--br-md)',
                                fontSize: 'var(--12px)',
                              }}
                            >
                              <span>{tag}</span>
                              <button
                                onClick={() => removeTag(index, tagIndex)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  cursor: 'pointer',
                                  padding: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                }}
                              >
                                <svg
                                  width="10"
                                  height="10"
                                  viewBox="0 0 15 15"
                                  fill="none"
                                  xmlns="http://www.w3.org/2000/svg"
                                  style={{ color: 'var(--clr-text-muted)' }}
                                >
                                  <path
                                    d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                                    fill="currentColor"
                                    fillRule="evenodd"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                  {/* Input for the last (always empty) tag */}
                  {field.tags && (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Input
                        id={`field-tag-${index}`}
                        type="text"
                        size="sm"
                        value={field.tags[field.tags.length - 1] || ''}
                        onChange={(e) => handleTagChange(index, field.tags!.length - 1, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addTag(index);
                          }
                        }}
                        placeholder="Type a keyword and press Enter"
                        style={{ flex: 1 }}
                      />
                      <Button
                        size="sm"
                        label="Add"
                        onClick={() => addTag(index)}
                      />
                    </div>
                  )}
                </div>
              ) : field.isArray && field.values ? (
                /* Regular array fields */
                <div style={{ flex: '1', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {field.values.map((val, valIndex) => (
                    <div key={valIndex} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Input
                        id={`field-value-${index}-${valIndex}`}
                        type="text"
                        size="sm"
                        value={val}
                        onChange={(e) => handleArrayFieldChange(index, valIndex, e.target.value)}
                        placeholder={`${field.key} ${valIndex + 1}`}
                        style={{ flex: 1 }}
                      />
                      {field.values && field.values.length > 1 && (
                        <IconButton
                          label="Remove"
                          size="md"
                          onClick={() => removeArrayFieldValue(index, valIndex)}
                          icon={
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 15 15"
                              fill="none"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                                fill="currentColor"
                                fillRule="evenodd"
                                clipRule="evenodd"
                              />
                            </svg>
                          }
                        />
                      )}
                    </div>
                  ))}
                  <Button
                    size="sm"
                    label={`Add ${field.key}`}
                    onClick={() => addArrayFieldValue(index)}
                  />
                </div>
              ) : (
                /* Regular single fields */
                <div style={{ flex: '1' }}>
                  <Input
                    id={`field-value-${index}`}
                    type="text"
                    size="sm"
                    value={field.value}
                    onChange={(e) => handleFieldChange(index, e.target.value)}
                    placeholder="Field value"
                  />
                </div>
              )}
              
              <IconButton
                label="Remove field"
                size="md"
                onClick={() => removeField(index)}
                icon={
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 15 15"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
                      fill="currentColor"
                      fillRule="evenodd"
                      clipRule="evenodd"
                    />
                  </svg>
                }
              />
            </div>
          </div>
        );
      })}

      <div style={{ position: 'relative' }} ref={addFieldRef}>
        <Button
          size="md"
          label="Add Field"
          onClick={() => setShowAddFieldDropdown(!showAddFieldDropdown)}
          style={{ width: '100%' }}
        />
        
        {showAddFieldDropdown && availableFieldsToAdd.length > 0 && (
          <div
            style={{
              position: 'absolute',
              bottom: '100%',
              left: 0,
              right: 0,
              marginBottom: '8px',
              background: 'var(--clr-background-medium)',
              border: '1px solid var(--clr-border)',
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              maxHeight: '300px',
              overflowY: 'auto',
              zIndex: 1000,
            }}
          >
            <div
              style={{
                padding: '4px',
                borderBottom: '1px solid var(--clr-border)',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--clr-text-secondary)',
              }}
            >
              Suggested Fields
            </div>
            {availableFieldsToAdd.map((field) => (
              <button
                key={field.value}
                onClick={() => addFieldWithSuggestion(field.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  textAlign: 'left',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: 'var(--clr-text-base)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--clr-background-light)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                {field.label}
              </button>
            ))}
            <div
              style={{
                padding: '4px',
                borderTop: '1px solid var(--clr-border)',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--clr-text-secondary)',
              }}
            >
              Actions
            </div>
            <button
              onClick={addEmptyField}
              style={{
                width: '100%',
                padding: '8px 12px',
                textAlign: 'left',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontSize: '14px',
                color: 'var(--clr-text-base)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--clr-background-light)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
              }}
            >
              Add Empty Field
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


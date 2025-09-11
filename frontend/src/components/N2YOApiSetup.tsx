import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Label } from '@/components/ui/label';
import { ExternalLink, Key, Info } from 'lucide-react';

interface N2YOApiSetupProps {
  onApiKeySet: (apiKey: string) => void;
  currentApiKey?: string;
}

const N2YOApiSetup: React.FC<N2YOApiSetupProps> = ({ onApiKeySet, currentApiKey }) => {
  const [apiKey, setApiKey] = useState(currentApiKey || '');
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateAndSaveApiKey = async () => {
    if (!apiKey.trim()) {
      setValidationError('Please enter an API key');
      return;
    }

    setIsValidating(true);
    setValidationError(null);

    try {
      // Test the API key with a simple request
      const response = await fetch(
        `https://api.n2yo.com/rest/v1/satellite/positions/25544/41.702/-76.014/0/2/&apiKey=${apiKey}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.ok) {
        // Save to localStorage
        localStorage.setItem('n2yo_api_key', apiKey);
        onApiKeySet(apiKey);
        setValidationError(null);
      } else {
        const errorData = await response.json();
        setValidationError(errorData.error || 'Invalid API key or network error');
      }
    } catch (error) {
      console.error('API validation error:', error);
      setValidationError('Unable to validate API key. Please check your network connection.');
      
      // Still save the key for offline use
      localStorage.setItem('n2yo_api_key', apiKey);
      onApiKeySet(apiKey);
    } finally {
      setIsValidating(false);
    }
  };

  const handleSkip = () => {
    // Use demo mode without API key
    onApiKeySet('');
  };

  return (
    <div className="min-h-screen bg-gradient-space flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-card/80 backdrop-blur-sm border-border">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Key className="w-6 h-6 text-primary" />
            <CardTitle>N2YO API Setup</CardTitle>
          </div>
          <CardDescription>
            Enter your N2YO API key to access real-time satellite data
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-4">
          <Alert className="border-primary/20 bg-primary/5">
            <Info className="h-4 w-4" />
            <AlertDescription>
              The N2YO API provides real-time satellite tracking data. You can get a free API key from their website.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="apiKey">API Key</Label>
            <Input
              id="apiKey"
              type="password"
              placeholder="Enter your N2YO API key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="bg-background/50"
            />
          </div>

          {validationError && (
            <Alert variant="destructive">
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Button 
              onClick={validateAndSaveApiKey} 
              disabled={isValidating}
              className="w-full"
            >
              {isValidating ? 'Validating...' : 'Save API Key'}
            </Button>
            
            <Button 
              variant="outline" 
              onClick={handleSkip}
              className="w-full"
            >
              Continue with Demo Data
            </Button>
          </div>

          <div className="text-center">
            <a
              href="https://www.n2yo.com/api/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary-glow transition-colors"
            >
              Get N2YO API Key
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="text-xs text-muted-foreground space-y-1">
            <p><strong>Note:</strong> The app will work in demo mode without an API key, but you'll see sample data instead of real-time satellite positions.</p>
            <p><strong>CORS Notice:</strong> Due to browser CORS restrictions, you may need to implement a backend proxy or use Supabase Edge Functions for production use.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default N2YOApiSetup;